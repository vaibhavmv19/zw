import { NextResponse } from "next/server";
import { db, syncDb } from "@/lib/db";
import { getRestaurant, orderDetail } from "@/lib/orders";
import { isSessionExpired } from "@/lib/sessions";
import { getSessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Everything the guest's browser needs about its dining session: the orders placed so far
 * and the combined bill, if one has been requested. Token comes from the tab (query) or the
 * httpOnly cookie for older tabs.
 */
export async function GET(request: Request) {
  await syncDb();
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") ?? "";
  const restaurant = getRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }

  const token = url.searchParams.get("token") ?? (await getSessionToken()) ?? "";
  const state = db();
  const session = token
    ? state.tableSessions.find((row) => row.token !== "" && row.token === token)
    : undefined;

  if (!session) {
    return NextResponse.json(
      { state: "none", session: null, orders: [], bill: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const bill = state.bills.find((row) => row.sessionId === session.id) ?? null;
  const orders = state.orders
    .filter((order) => order.sessionId === session.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((order) => orderDetail(order.id)!);

  const active = session.status === "open" && !isSessionExpired(session);

  return NextResponse.json(
    {
      state: active ? "active" : "closed",
      session: {
        id: session.id,
        tableCode: session.tableCode,
        tableLabel: session.tableLabel,
        status: session.status,
        active,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        closedReason: session.closedReason,
      },
      orders,
      bill,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
