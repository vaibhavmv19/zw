import { NextResponse } from "next/server";
import { closeSessionAsStaff } from "@/lib/billing";
import { db, syncDb } from "@/lib/db";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Abandoned-session recovery: staff close a table, voiding any unpaid bill, and a fresh
 * session is opened for the next guests. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await syncDb();

  const state = db();
  const session = state.tableSessions.find((row) => row.id === id);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const restaurant = state.restaurants.find((row) => row.id === session.restaurantId);
  const role = restaurant ? await getStaffRole(restaurant.slug) : null;
  if (!restaurant || !role) {
    return NextResponse.json({ error: "Staff sign-in required" }, { status: 401 });
  }

  let reason = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    reason = String(body.reason ?? "");
  } catch {
    reason = "";
  }

  const result = await closeSessionAsStaff(id, role, reason);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status ?? 409 });
  }
  return NextResponse.json({ ok: true });
}
