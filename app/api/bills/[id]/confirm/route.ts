import { NextResponse } from "next/server";
import { confirmCash } from "@/lib/billing";
import { db, syncDb } from "@/lib/db";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Staff confirms cash was handed over at the table. This is what settles a cash bill. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await syncDb();

  const state = db();
  const bill = state.bills.find((row) => row.id === id);
  if (!bill) {
    return NextResponse.json({ error: "Bill not found" }, { status: 404 });
  }

  const restaurant = state.restaurants.find((row) => row.id === bill.restaurantId);
  const role = restaurant ? await getStaffRole(restaurant.slug) : null;
  if (!restaurant || !role) {
    return NextResponse.json({ error: "Staff sign-in required" }, { status: 401 });
  }

  const result = await confirmCash(id, role);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, bill: result.bill ?? null }, { status: result.status });
  }
  return NextResponse.json({ bill: result.bill, settled: true });
}
