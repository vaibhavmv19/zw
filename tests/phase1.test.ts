import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { before, beforeEach, test } from "node:test";

// Point the demo store at a throwaway file and keep the optional shared store off, so these
// tests never touch data/zawdx.json or a real Redis instance.
process.env.ZAWDX_DB_FILE = path.join(
  os.tmpdir(),
  `zawdx-test-${process.pid}-${Date.now()}.json`,
);
delete process.env.KV_REST_API_URL;
delete process.env.KV_REST_API_TOKEN;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

type Modules = {
  db: typeof import("../lib/db");
  orders: typeof import("../lib/orders");
  sessions: typeof import("../lib/sessions");
  billing: typeof import("../lib/billing");
};

let mods!: Modules;

before(async () => {
  mods = {
    db: await import("../lib/db"),
    orders: await import("../lib/orders"),
    sessions: await import("../lib/sessions"),
    billing: await import("../lib/billing"),
  };
});

beforeEach(async () => {
  await mods.db.resetDb();
});

async function startTable(code = "T01") {
  const restaurant = mods.orders.getRestaurant("spice-route");
  assert.ok(restaurant, "seed restaurant is missing");
  const table = mods.orders.findTable(restaurant.id, code);
  assert.ok(table, `table ${code} is missing`);
  const session = await mods.sessions.openTableSession(restaurant.id, table);
  return { restaurant, table, session };
}

async function place(token: string, qty: number, menuItemId = "it_paneer_tikka") {
  const result = await mods.orders.createOrder({
    slug: "spice-route",
    sessionToken: token,
    items: [{ menuItemId, qty }],
  });
  if (!result.ok) throw new Error(result.error);
  return result.order;
}

async function openBill(token: string) {
  const result = await mods.billing.requestBill("spice-route", token);
  if (!result.ok) throw new Error(result.error);
  return result.bill;
}

function payInput(
  billId: string,
  sessionToken: string,
  overrides: Partial<import("../lib/billing").PayInput> = {},
) {
  return {
    billId,
    sessionToken,
    method: "upi" as const,
    tip: 0,
    tipStaff: "",
    phone: "",
    consent: false,
    idempotencyKey: `idem-${Math.random().toString(36).slice(2, 12)}`,
    ...overrides,
  };
}

test("orders from one table accumulate on one combined bill", async () => {
  const { session } = await startTable("T01");

  const first = await place(session.token, 2);
  const second = await place(session.token, 1);

  assert.notEqual(first.id, second.id, "each order keeps its own id");
  assert.equal(first.sessionId, session.id);
  assert.equal(second.sessionId, session.id);
  assert.equal(first.billId, null, "no bill exists until the guest asks for one");

  const bill = await openBill(session.token);
  assert.equal(bill.orderIds.length, 2);
  assert.equal(bill.subtotal, 960, "2x320 + 1x320");
  assert.equal(bill.tax, 48, "5% GST on food");
  assert.equal(bill.total, 1008);

  const again = await openBill(session.token);
  assert.equal(again.id, bill.id, "asking twice never creates a second bill");
});

test("concurrent orders land in the same session without losing a ticket", async () => {
  const { session } = await startTable("T02");

  const results = await Promise.all(
    Array.from({ length: 8 }, (_, index) =>
      mods.orders.createOrder({
        slug: "spice-route",
        sessionToken: session.token,
        items: [{ menuItemId: index % 2 === 0 ? "it_butter_naan" : "it_lime_soda", qty: 1 }],
      }),
    ),
  );

  for (const result of results) {
    assert.equal(result.ok, true, result.ok ? "" : result.error);
  }

  const state = mods.db.db();
  const placed = state.orders.filter((order) => order.sessionId === session.id);
  assert.equal(placed.length, 8);
  assert.equal(new Set(placed.map((order) => order.id)).size, 8);

  const bill = await openBill(session.token);
  assert.equal(
    bill.lines.reduce((sum, line) => sum + line.qty, 0),
    8,
    "every concurrent order appears on the bill",
  );
});

test("a simulated payment failure leaves the bill open and payable", async () => {
  const { session } = await startTable("T03");
  await place(session.token, 1);
  const bill = await openBill(session.token);

  const failed = await mods.billing.payBill(
    payInput(bill.id, session.token, { simulateFailure: true, idempotencyKey: "idem-failure-1" }),
  );
  assert.equal(failed.ok, false);
  if (failed.ok) return;
  assert.equal(failed.status, 402);

  const state = mods.db.db();
  assert.equal(state.bills.find((row) => row.id === bill.id)?.status, "open");
  assert.equal(session.status, "open", "a failed payment must not close the table");

  const retry = await mods.billing.payBill(
    payInput(bill.id, session.token, { idempotencyKey: "idem-failure-2", tip: 50 }),
  );
  assert.equal(retry.ok, true);
  if (!retry.ok) return;
  assert.equal(retry.settled, true);
  assert.equal(retry.bill.tip, 50);
  assert.equal(retry.bill.total, bill.subtotal + bill.tax + 50);
});

test("duplicate payment callbacks settle once and open exactly one next session", async () => {
  const { session } = await startTable("T04");
  await place(session.token, 2);
  const bill = await openBill(session.token);

  const key = "idem-duplicate-1";
  const first = await mods.billing.payBill(
    payInput(bill.id, session.token, { idempotencyKey: key, tip: 20, tipStaff: "Ravi" }),
  );
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.settled, true);

  const replay = await mods.billing.payBill(
    payInput(bill.id, session.token, { idempotencyKey: key, tip: 20, tipStaff: "Ravi" }),
  );
  assert.equal(replay.ok, true, "a replayed callback returns the original result");
  if (!replay.ok) return;
  assert.equal(replay.settled, true);

  // A second, different payment attempt on a paid bill is refused.
  const late = await mods.billing.payBill(
    payInput(bill.id, session.token, { idempotencyKey: "idem-duplicate-2" }),
  );
  assert.equal(late.ok, false);

  const state = mods.db.db();
  assert.equal(state.bills.filter((row) => row.sessionId === session.id).length, 1);
  assert.equal(
    state.paymentAttempts.filter((attempt) => attempt.billId === bill.id && attempt.status === "succeeded")
      .length,
    1,
    "only one successful attempt",
  );

  const sessionsForTable = state.tableSessions.filter((row) => row.tableId === session.tableId);
  assert.equal(sessionsForTable.filter((row) => row.status === "open").length, 1);

  assert.equal(session.status, "closed");
  assert.equal(session.closedReason, "paid");
  assert.ok(session.invalidatedAt, "the old token is invalidated");

  const fresh = sessionsForTable.find((row) => row.status === "open")!;
  assert.notEqual(fresh.id, session.id);
  assert.notEqual(fresh.token, "");

  for (const order of state.orders.filter((row) => row.sessionId === session.id)) {
    assert.equal(order.paymentStatus, "paid");
    assert.equal(order.paymentMethod, "upi");
  }
});

test("a stale tab cannot order into the fresh session", async () => {
  const { restaurant, table, session } = await startTable("T05");
  await place(session.token, 1);
  const bill = await openBill(session.token);

  const paid = await mods.billing.payBill(
    payInput(bill.id, session.token, { idempotencyKey: "idem-stale-1" }),
  );
  assert.equal(paid.ok, true);

  const stale = await mods.orders.createOrder({
    slug: "spice-route",
    sessionToken: session.token,
    items: [{ menuItemId: "it_butter_naan", qty: 1 }],
  });
  assert.equal(stale.ok, false);
  if (stale.ok) return;
  assert.equal(stale.status, 409);

  // The next guest taps the same permanent table tag and gets a brand new session.
  const next = await mods.sessions.openTableSession(restaurant.id, table);
  assert.notEqual(next.id, session.id);
  assert.notEqual(next.token, session.token);
  assert.equal(next.status, "open");

  const order = await place(next.token, 1);
  assert.equal(order.sessionId, next.id);

  const secondBill = await openBill(next.token);
  assert.equal(secondBill.orderIds.length, 1);
  assert.notEqual(secondBill.id, bill.id);
});

test("cash stays open until staff confirm it", async () => {
  const { session } = await startTable("T06");
  await place(session.token, 1);
  const bill = await openBill(session.token);

  const started = await mods.billing.payBill(
    payInput(bill.id, session.token, {
      method: "cash",
      tip: 100,
      phone: "98765 43210",
      consent: true,
      idempotencyKey: "idem-cash-1",
    }),
  );
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.settled, false);
  assert.equal(started.bill.status, "awaiting_cash");
  assert.equal(started.bill.whatsapp.phone, "9876543210");
  assert.equal(started.bill.whatsapp.consent, true);
  assert.equal(session.status, "open", "cash alone does not close the table");

  const blocked = await mods.orders.createOrder({
    slug: "spice-route",
    sessionToken: session.token,
    items: [{ menuItemId: "it_butter_naan", qty: 1 }],
  });
  assert.equal(blocked.ok, false, "no new orders while the bill is settling");

  const confirmed = await mods.billing.confirmCash(bill.id, "kitchen");
  assert.equal(confirmed.ok, true);
  if (!confirmed.ok) return;
  assert.equal(confirmed.bill.status, "paid");
  assert.equal(confirmed.bill.payment?.method, "cash");
  assert.equal(session.status, "closed");

  const auditActions = mods.db.db().auditLogs.map((event) => event.action);
  assert.ok(auditActions.includes("payment.cash_confirmed"));
  assert.ok(auditActions.includes("bill.paid"));
});

test("an idle session expires and the tag opens a replacement", async () => {
  const { restaurant, table, session } = await startTable("T01");

  await mods.db.mutate((state) => {
    const row = state.tableSessions.find((item) => item.id === session.id)!;
    row.expiresAt = new Date(Date.now() - 1000).toISOString();
    return undefined;
  });

  const rejected = await mods.orders.createOrder({
    slug: "spice-route",
    sessionToken: session.token,
    items: [{ menuItemId: "it_butter_naan", qty: 1 }],
  });
  assert.equal(rejected.ok, false);

  const reopened = await mods.sessions.openTableSession(restaurant.id, table);
  assert.notEqual(reopened.id, session.id);
  assert.equal(session.closedReason, "abandoned");
  assert.ok(session.invalidatedAt);

  const order = await place(reopened.token, 1);
  assert.equal(order.sessionId, reopened.id);
});

test("staff can close an abandoned table and void its unpaid bill", async () => {
  const { session } = await startTable("T03");
  await place(session.token, 2);
  const bill = await openBill(session.token);

  const closed = await mods.billing.closeSessionAsStaff(session.id, "owner", "Guests left");
  assert.equal(closed.ok, true);

  const state = mods.db.db();
  assert.equal(session.status, "closed");
  assert.equal(session.closedReason, "staff");
  const voided = state.bills.find((row) => row.id === bill.id)!;
  assert.equal(voided.status, "void");
  assert.equal(voided.voidReason, "Guests left");
  assert.equal(
    state.tableSessions.filter((row) => row.tableId === session.tableId && row.status === "open")
      .length,
    1,
  );
});

test("a bill cannot be paid with another session's token", async () => {
  const first = await startTable("T01");
  const second = await startTable("T02");

  await place(first.session.token, 1);
  const bill = await openBill(first.session.token);

  const stolen = await mods.billing.payBill(
    payInput(bill.id, second.session.token, { idempotencyKey: "idem-cross-1" }),
  );
  assert.equal(stolen.ok, false);
  if (stolen.ok) return;
  assert.equal(stolen.status, 403);
  assert.equal(first.session.status, "open");
});
