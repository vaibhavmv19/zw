import { NextResponse } from "next/server";
import { db, syncDb } from "@/lib/db";
import { updateMenuItem } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  await syncDb();
  const item = db().menuItems.find((m) => m.id === id);
  if (!item) {
    return NextResponse.json({ error: "Menu item not found" }, { status: 404 });
  }

  const restaurant = db().restaurants.find((r) => r.id === item.restaurantId);
  if (!restaurant || !(await getStaffRole(restaurant.slug))) {
    return NextResponse.json({ error: "Staff sign-in required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const result = await updateMenuItem(id, {
    price: payload.price === undefined ? undefined : Number(payload.price),
    available: payload.available === undefined ? undefined : Boolean(payload.available),
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const updated = db().menuItems.find((m) => m.id === id)!;
  return NextResponse.json({ item: updated });
}
