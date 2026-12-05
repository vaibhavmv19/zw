import { NextResponse } from "next/server";
import { orderDetail, transitionOrder } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";
import { db, syncDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await syncDb();
  const order = orderDetail(id);
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  const restaurant = db().restaurants.find((r) => r.id === order.restaurantId);
  return NextResponse.json(
    { order, restaurantName: restaurant?.name ?? "" },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await syncDb();
  const existing = orderDetail(id);
  if (!existing) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const restaurant = db().restaurants.find((r) => r.id === existing.restaurantId);
  if (!restaurant || !(await getStaffRole(restaurant.slug))) {
    return NextResponse.json({ error: "Staff sign-in required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const action = String((body as Record<string, unknown>).action ?? "");
  const result = await transitionOrder(id, action);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ order: result.order });
}
