import { db, mutate, newId } from "./db";
import { computeBill } from "./format";
import {
  closeSessionAndOpenNext,
  isSessionExpired,
  lookupSession,
  nowIso,
  SESSION_ERRORS,
  touchSession,
} from "./sessions";
import type {
  AuditEvent,
  Bill,
  BillLine,
  Db,
  Order,
  PaymentAttempt,
  PaymentMethod,
  Restaurant,
  TableSession,
} from "./types";

export const TIP_PRESETS = [0, 20, 50, 100];
export const MAX_TIP = 5000;

export type BillResult =
  | { ok: true; bill: Bill }
  | { ok: false; error: string; status: number };

export type PayResult =
  | { ok: true; bill: Bill; settled: boolean }
  | { ok: false; error: string; status: number; bill?: Bill };

function audit(
  state: Db,
  restaurantId: string,
  actor: string,
  action: string,
  target: string,
  detail: string,
  at: string,
): void {
  const event: AuditEvent = {
    id: newId("aud"),
    restaurantId,
    actor: actor.slice(0, 60),
    action,
    target,
    detail: detail.slice(0, 300),
    at,
  };
  state.auditLogs.push(event);
}

function billableOrders(state: Db, sessionId: string): Order[] {
  return state.orders
    .filter((order) => order.sessionId === sessionId && order.status !== "cancelled")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function linesFor(state: Db, orders: Order[]): BillLine[] {
  const orderIds = new Set(orders.map((order) => order.id));
  return state.orderItems
    .filter((item) => orderIds.has(item.orderId))
    .map((item) => {
      const order = orders.find((row) => row.id === item.orderId)!;
      return {
        orderId: order.id,
        orderCode: order.code,
        menuItemId: item.menuItemId,
        name: item.name,
        price: item.price,
        qty: item.qty,
        notes: item.notes,
      };
    });
}

/** Recompute every figure server-side. The browser never supplies prices or taxes. */
function refreshBill(
  state: Db,
  bill: Bill,
  orders: Order[],
  restaurant: Restaurant,
  tip: number,
  at: string,
): void {
  bill.orderIds = orders.map((order) => order.id);
  bill.lines = linesFor(state, orders);
  const subtotal = bill.lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const totals = computeBill(subtotal, restaurant.taxRate, restaurant.serviceChargeRate);
  bill.subtotal = totals.subtotal;
  bill.tax = totals.tax;
  bill.serviceCharge = totals.serviceCharge;
  bill.tip = Math.max(0, Math.round(tip));
  bill.total = totals.total + bill.tip;
  bill.taxRate = restaurant.taxRate;
  bill.serviceChargeRate = restaurant.serviceChargeRate;
  bill.updatedAt = at;
  for (const order of orders) order.billId = bill.id;
}

function settleBill(state: Db, bill: Bill, attempt: PaymentAttempt, at: string): void {
  attempt.status = "succeeded";
  attempt.failureReason = null;
  bill.status = "paid";
  bill.paidAt = at;
  bill.updatedAt = at;
  bill.payment = {
    method: attempt.method,
    provider: attempt.provider,
    reference: attempt.reference ?? "",
    simulated: attempt.simulated,
    at,
  };

  for (const order of state.orders) {
    if (!bill.orderIds.includes(order.id)) continue;
    order.paymentStatus = "paid";
    order.paymentMethod = attempt.method;
    order.billId = bill.id;
    order.updatedAt = at;
  }

  const session = state.tableSessions.find((row) => row.id === bill.sessionId);
  if (session && session.status === "open") {
    const next = closeSessionAndOpenNext(state, session, "paid", at);
    audit(
      state,
      bill.restaurantId,
      "system",
      "session.closed",
      session.id,
      next
        ? `Paid on ${bill.code}; next session ${next.id} opened for ${session.tableCode}.`
        : `Paid on ${bill.code}; no next session opened.`,
      at,
    );
  }

  audit(state, bill.restaurantId, "system", "bill.paid", bill.id, `${bill.total} via ${attempt.method}`, at);
}

/**
 * Create (or return) the single combined bill for a session. One bill per session is what
 * makes duplicate billing impossible; additional orders simply refresh the open bill.
 */
export async function requestBill(slug: string, token: string): Promise<BillResult> {
  return mutate((state): BillResult => {
    const restaurant = state.restaurants.find((row) => row.slug === slug);
    if (!restaurant) return { ok: false, error: "Restaurant not found", status: 404 };

    const lookup = lookupSession(state, token);
    if (!lookup.ok) {
      return { ok: false, error: SESSION_ERRORS[lookup.reason], status: 409 };
    }
    const session = lookup.session;

    const orders = billableOrders(state, session.id);
    if (!orders.length) {
      return { ok: false, error: "There are no orders on this table yet.", status: 400 };
    }

    const at = nowIso();
    let bill = state.bills.find((row) => row.sessionId === session.id);

    if (!bill) {
      bill = {
        id: newId("bill"),
        code: `B-${1000 + state.bills.length + 1}`,
        restaurantId: restaurant.id,
        sessionId: session.id,
        tableId: session.tableId,
        tableCode: session.tableCode,
        orderIds: [],
        lines: [],
        subtotal: 0,
        tax: 0,
        serviceCharge: 0,
        tip: 0,
        total: 0,
        taxRate: restaurant.taxRate,
        serviceChargeRate: restaurant.serviceChargeRate,
        status: "open",
        createdAt: at,
        updatedAt: at,
        paidAt: null,
        voidReason: null,
        payment: null,
        tipEntry: null,
        whatsapp: { phone: "", consent: false, status: "not_configured", savedAt: null },
      };
      state.bills.push(bill);
      audit(state, restaurant.id, "guest", "bill.opened", bill.id, `Table ${session.tableCode}`, at);
    }

    if (bill.status === "paid" || bill.status === "void") {
      return { ok: true, bill };
    }

    refreshBill(state, bill, orders, restaurant, bill.tipEntry?.amount ?? 0, at);
    touchSession(session, at);
    return { ok: true, bill };
  });
}

export interface PayInput {
  billId: string;
  sessionToken: string;
  method: PaymentMethod;
  tip: number;
  tipStaff: string;
  phone: string;
  consent: boolean;
  idempotencyKey: string;
  simulateFailure?: boolean;
}

const PHONE_RE = /^\+?[0-9][0-9\s-]{7,17}$/;

export function normalisePhone(raw: string): string {
  return raw.replace(/[^0-9]/g, "").slice(0, 15);
}

export function phoneIsValid(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (!PHONE_RE.test(trimmed)) return false;
  const digits = normalisePhone(trimmed);
  return digits.length >= 8 && digits.length <= 15;
}

/**
 * Pay the combined bill.
 *
 * The whole transition (recompute, tip, lock, attempt, settle, close session, open the next
 * one) runs in one synchronous mutation, so a bill cannot be half-paid. Replaying the same
 * `idempotencyKey` returns the original outcome instead of charging twice.
 */
export async function payBill(input: PayInput): Promise<PayResult> {
  return mutate((state): PayResult => {
    const bill = state.bills.find((row) => row.id === input.billId);
    if (!bill) return { ok: false, error: "Bill not found", status: 404 };

    const restaurant = state.restaurants.find((row) => row.id === bill.restaurantId);
    if (!restaurant) return { ok: false, error: "Restaurant not found", status: 404 };

    const key = input.idempotencyKey.trim();
    if (key.length < 8 || key.length > 80) {
      return { ok: false, error: "A valid idempotency key is required", status: 400 };
    }

    const method: PaymentMethod = input.method === "cash" ? "cash" : "upi";
    const tip = Number(input.tip ?? 0);
    if (!Number.isFinite(tip) || tip < 0 || tip > MAX_TIP) {
      return { ok: false, error: `Tip must be between 0 and ${MAX_TIP}`, status: 400 };
    }
    if (!phoneIsValid(input.phone)) {
      return { ok: false, error: "Enter a valid WhatsApp number", status: 400 };
    }
    const phone = normalisePhone(input.phone);
    if (phone && !input.consent) {
      return {
        ok: false,
        error: "Confirm the WhatsApp consent box, or clear the phone number.",
        status: 400,
      };
    }

    const replay = state.paymentAttempts.find(
      (attempt) => attempt.billId === bill.id && attempt.idempotencyKey === key,
    );
    if (replay) {
      if (bill.status === "paid") return { ok: true, bill, settled: true };
      if (replay.status === "failed") {
        return {
          ok: false,
          status: 402,
          error: replay.failureReason ?? "That payment attempt failed",
          bill,
        };
      }
      return { ok: true, bill, settled: false };
    }

    if (bill.status === "paid") {
      return { ok: false, error: "This bill has already been paid", status: 409, bill };
    }
    if (bill.status === "void") {
      return { ok: false, error: "This bill was closed by staff", status: 409, bill };
    }

    const session = state.tableSessions.find((row) => row.id === bill.sessionId);
    if (!session || session.token === "" || session.token !== input.sessionToken) {
      return {
        ok: false,
        error: "This session token is no longer valid for payment. Ask staff for help.",
        status: 403,
        bill,
      };
    }
    if (session.status !== "open") {
      return { ok: false, error: SESSION_ERRORS.closed, status: 409, bill };
    }
    if (isSessionExpired(session)) {
      return { ok: false, error: SESSION_ERRORS.expired, status: 409, bill };
    }

    const orders = billableOrders(state, session.id);
    if (!orders.length) {
      return { ok: false, error: "There are no orders on this table.", status: 400, bill };
    }

    const at = nowIso();
    refreshBill(state, bill, orders, restaurant, Math.round(tip), at);
    bill.tipEntry = {
      amount: bill.tip,
      staffName: (input.tipStaff ?? "").trim().slice(0, 60),
      at: bill.tip > 0 ? at : null,
    };
    bill.whatsapp = {
      phone,
      consent: Boolean(input.consent) && Boolean(phone),
      status: "not_configured",
      savedAt: phone ? at : null,
    };

    const attempt: PaymentAttempt = {
      id: newId("pay"),
      billId: bill.id,
      method,
      provider: method === "upi" ? "UPI (simulated)" : "Cash at table",
      status: "pending",
      reference: null,
      simulated: true,
      at,
      idempotencyKey: key,
      failureReason: null,
    };
    state.paymentAttempts.push(attempt);

    if (input.simulateFailure) {
      attempt.status = "failed";
      attempt.failureReason = "The UPI payment failed. Your bill is still open.";
      audit(state, restaurant.id, "guest", "payment.failed", bill.id, "Simulated UPI failure", at);
      return { ok: false, status: 402, error: attempt.failureReason, bill };
    }

    if (method === "cash") {
      bill.status = "awaiting_cash";
      audit(state, restaurant.id, "guest", "payment.cash_requested", bill.id, bill.code, at);
      return { ok: true, bill, settled: false };
    }

    bill.status = "locked";
    attempt.reference = `SIMUPI${Math.random().toString().slice(2, 8)}`;
    settleBill(state, bill, attempt, at);
    return { ok: true, bill, settled: true };
  });
}

/** Staff confirms cash handed over at the table. Idempotent. */
export async function confirmCash(billId: string, actor: string): Promise<PayResult> {
  return mutate((state): PayResult => {
    const bill = state.bills.find((row) => row.id === billId);
    if (!bill) return { ok: false, error: "Bill not found", status: 404 };
    if (bill.status === "paid") return { ok: true, bill, settled: true };
    if (bill.status !== "awaiting_cash") {
      return { ok: false, error: "This bill is not waiting for cash", status: 409, bill };
    }

    const attempt = state.paymentAttempts
      .filter((row) => row.billId === bill.id && row.method === "cash")
      .at(-1);
    if (!attempt) return { ok: false, error: "No cash payment was started", status: 409, bill };

    const at = nowIso();
    attempt.reference = `CASH-${bill.tableCode}-${Date.now().toString().slice(-5)}`;
    settleBill(state, bill, attempt, at);
    audit(state, bill.restaurantId, actor || "staff", "payment.cash_confirmed", bill.id, bill.code, at);
    return { ok: true, bill, settled: true };
  });
}

/** Abandoned-session recovery: staff close a table, voiding any unpaid bill. */
export async function closeSessionAsStaff(
  sessionId: string,
  actor: string,
  reason: string,
): Promise<{ ok: boolean; error?: string; status?: number }> {
  return mutate((state) => {
    const session = state.tableSessions.find((row) => row.id === sessionId);
    if (!session || session.status !== "open") {
      return { ok: false, error: "That table session is not open", status: 409 };
    }

    const at = nowIso();
    const bill = state.bills.find((row) => row.sessionId === session.id);
    const detail = reason.trim().slice(0, 200) || "Closed by staff";

    if (bill && bill.status !== "paid") {
      bill.status = "void";
      bill.voidReason = detail;
      bill.updatedAt = at;
    }

    audit(state, session.restaurantId, actor || "staff", "session.closed", session.id, detail, at);
    closeSessionAndOpenNext(state, session, "staff", at);
    return { ok: true };
  });
}

export interface StaffBillView {
  bill: Bill;
  sessionId: string;
  tableCode: string;
  openedAt: string;
}

/** Bills staff must act on: cash waiting to be confirmed, plus open bills on live tables. */
export function staffBills(slug: string): StaffBillView[] {
  const state = db();
  const restaurant = state.restaurants.find((row) => row.slug === slug);
  if (!restaurant) return [];

  return state.bills
    .filter(
      (bill) =>
        bill.restaurantId === restaurant.id &&
        (bill.status === "awaiting_cash" ||
          (bill.status === "open" &&
            state.tableSessions.some((row) => row.id === bill.sessionId && row.status === "open"))),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((bill) => {
      const session = state.tableSessions.find((row) => row.id === bill.sessionId);
      return {
        bill,
        sessionId: bill.sessionId,
        tableCode: bill.tableCode,
        openedAt: session?.createdAt ?? bill.createdAt,
      } satisfies StaffBillView;
    });
}
