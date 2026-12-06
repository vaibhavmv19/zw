import { db, mutate, newId } from "./db";
import { computeBill } from "./format";
import {
  isSessionExpired,
  lookupSession,
  nowIso,
  SESSION_ERRORS,
  touchSession,
} from "./sessions";
import type {
  DiningTable,
  MenuItem,
  Order,
  OrderDetail,
  OrderItem,
  OrderStatus,
  Restaurant,
} from "./types";

export function getRestaurant(slug: string): Restaurant | undefined {
  return db().restaurants.find((r) => r.slug === slug);
}

export function listTables(restaurantId: string): DiningTable[] {
  return db().diningTables.filter((t) => t.restaurantId === restaurantId);
}

export function findTable(restaurantId: string, code: string): DiningTable | undefined {
  return db().diningTables.find(
    (t) => t.restaurantId === restaurantId && t.code.toLowerCase() === code.toLowerCase(),
  );
}

export function menuFor(restaurantId: string) {
  const state = db();
  return {
    categories: state.categories
      .filter((c) => c.restaurantId === restaurantId)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    items: state.menuItems
      .filter((i) => i.restaurantId === restaurantId)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export function orderDetail(id: string): OrderDetail | null {
  const state = db();
  const order = state.orders.find((o) => o.id === id);
  if (!order) return null;
  const bill = order.billId ? state.bills.find((b) => b.id === order.billId) : undefined;
  const payment = bill
    ? (state.paymentAttempts.filter((p) => p.billId === bill.id).at(-1) ?? null)
    : null;
  return {
    ...order,
    items: state.orderItems.filter((i) => i.orderId === id),
    payment,
  };
}

export function orderByCode(code: string): Order | undefined {
  return db().orders.find((o) => o.code === code);
}

const ACTIVE: OrderStatus[] = ["received", "accepted", "preparing", "ready"];

export function activeOrders(restaurantId: string): OrderDetail[] {
  return db()
    .orders.filter((o) => o.restaurantId === restaurantId && ACTIVE.includes(o.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((o) => orderDetail(o.id)!);
}

export function recentOrders(restaurantId: string, limit = 30): OrderDetail[] {
  return db()
    .orders.filter((o) => o.restaurantId === restaurantId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((o) => orderDetail(o.id)!);
}

export interface CreateOrderInput {
  slug: string;
  /** Temporary token from the table tag. The server derives the table from it. */
  sessionToken: string;
  guestName?: string;
  guestPhone?: string;
  notes?: string;
  items: { menuItemId: string; qty: number; notes?: string }[];
}

export type CreateOrderResult =
  | { ok: true; order: OrderDetail }
  | { ok: false; error: string; status: number };

/**
 * Place one order into the table's active session. No payment happens here: every order on
 * the session accumulates into the combined bill the guest requests at the end.
 */
export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  const restaurant = getRestaurant(input.slug);
  if (!restaurant) return { ok: false, error: "Restaurant not found", status: 404 };

  const lookup = lookupSession(db(), input.sessionToken ?? "");
  if (!lookup.ok) {
    return { ok: false, error: SESSION_ERRORS[lookup.reason], status: 409 };
  }
  const session = lookup.session;
  if (session.restaurantId !== restaurant.id) {
    return { ok: false, error: SESSION_ERRORS.closed, status: 409 };
  }

  const requested = (input.items ?? []).filter((line) => Number(line.qty) > 0);
  if (!requested.length) return { ok: false, error: "Your cart is empty", status: 400 };

  const state = db();
  const priced: { item: MenuItem; qty: number; notes: string }[] = [];

  for (const line of requested) {
    const item = state.menuItems.find((m) => m.id === line.menuItemId);
    if (!item || item.restaurantId !== restaurant.id) {
      return { ok: false, error: "An item in your cart is no longer on the menu", status: 400 };
    }
    if (!item.available) {
      return { ok: false, error: `${item.name} just sold out. Please remove it.`, status: 409 };
    }
    const qty = Math.min(20, Math.max(1, Math.floor(Number(line.qty))));
    priced.push({ item, qty, notes: (line.notes ?? "").slice(0, 160) });
  }

  const subtotal = priced.reduce((sum, line) => sum + line.item.price * line.qty, 0);
  const bill = computeBill(subtotal, restaurant.taxRate, restaurant.serviceChargeRate);
  const orderId = newId("ord");

  const outcome = await mutate((): CreateOrderResult => {
    const live = state.tableSessions.find((row) => row.id === session.id);
    // Re-check inside the mutation: a payment may have closed this session moments ago.
    if (!live || live.status !== "open" || isSessionExpired(live)) {
      return { ok: false, error: SESSION_ERRORS.closed, status: 409 };
    }

    const existingBill = state.bills.find((row) => row.sessionId === live.id);
    if (existingBill && existingBill.status !== "open") {
      return {
        ok: false,
        error: "This bill is being settled. Ask staff if you need to add something.",
        status: 409,
      };
    }

    const at = nowIso();
    const table = state.diningTables.find((row) => row.id === live.tableId);
    const sequence = 1000 + state.orders.length + 1;

    const order: Order = {
      id: orderId,
      code: `#${sequence}`,
      restaurantId: restaurant.id,
      sessionId: live.id,
      billId: null,
      tableId: live.tableId,
      tableCode: live.tableCode,
      tableLabel: table?.zone ?? live.tableLabel,
      guestName: (input.guestName ?? "").trim().slice(0, 60),
      guestPhone: (input.guestPhone ?? "").trim().slice(0, 20),
      notes: (input.notes ?? "").trim().slice(0, 240),
      status: "received",
      subtotal: bill.subtotal,
      tax: bill.tax,
      total: bill.total,
      paymentMethod: null,
      paymentStatus: "pending",
      createdAt: at,
      updatedAt: at,
      statusHistory: [{ status: "received", at }],
    };

    state.orders.push(order);

    for (const line of priced) {
      const orderItem: OrderItem = {
        id: newId("oi"),
        orderId,
        menuItemId: line.item.id,
        name: line.item.name,
        price: line.item.price,
        qty: line.qty,
        notes: line.notes,
      };
      state.orderItems.push(orderItem);
    }

    touchSession(live, at);
    return { ok: true, order: { ...order, items: [], payment: null } };
  });

  if (!outcome.ok) return outcome;
  return { ok: true, order: orderDetail(orderId)! };
}

const NEXT: Record<string, { from: OrderStatus[]; to: OrderStatus }> = {
  accept: { from: ["received"], to: "accepted" },
  prepare: { from: ["accepted"], to: "preparing" },
  ready: { from: ["preparing"], to: "ready" },
  serve: { from: ["ready"], to: "served" },
  cancel: { from: ["received", "accepted"], to: "cancelled" },
};

export type OrderAction = keyof typeof NEXT;

export async function transitionOrder(
  id: string,
  action: string,
): Promise<{ ok: true; order: OrderDetail } | { ok: false; error: string; status: number }> {
  const rule = NEXT[action];
  if (!rule) return { ok: false, error: "Unknown action", status: 400 };

  const state = db();
  const order = state.orders.find((o) => o.id === id);
  if (!order) return { ok: false, error: "Order not found", status: 404 };
  if (!rule.from.includes(order.status)) {
    return {
      ok: false,
      error: `Order ${order.code} is already ${order.status}`,
      status: 409,
    };
  }

  const now = nowIso();
  await mutate((state) => {
    const target = state.orders.find((o) => o.id === id)!;
    target.status = rule.to;
    target.updatedAt = now;
    target.statusHistory.push({ status: rule.to, at: now });
  });

  return { ok: true, order: orderDetail(id)! };
}

export async function updateMenuItem(
  id: string,
  patch: { price?: number; available?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  const state = db();
  const item = state.menuItems.find((m) => m.id === id);
  if (!item) return { ok: false, error: "Menu item not found" };

  if (patch.price !== undefined) {
    const price = Number(patch.price);
    if (!Number.isFinite(price) || price < 0 || price > 100000) {
      return { ok: false, error: "Price must be between 0 and 100000" };
    }
  }

  await mutate((state) => {
    const target = state.menuItems.find((m) => m.id === id)!;
    if (patch.price !== undefined) target.price = Math.round(Number(patch.price));
    if (patch.available !== undefined) target.available = Boolean(patch.available);
  });

  return { ok: true };
}
