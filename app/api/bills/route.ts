import { NextResponse } from "next/server";
import { requestBill, staffBills } from "@/lib/billing";
import { syncDb } from "@/lib/db";
import { getRestaurant } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Guest requests the bill: one combined bill for every order on the session. */
export async function POST(request: Request) {
  await syncDb();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const result = await requestBill(
    String(payload.slug ?? ""),
    String(payload.sessionToken ?? ""),
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ bill: result.bill }, { status: 201 });
}

/** Staff view: bills waiting for cash confirmation, plus open bills. */
export async function GET(request: Request) {
  await syncDb();
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug") ?? "";
  const restaurant = getRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }

  const role = await getStaffRole(slug);
  if (!role) {
    return NextResponse.json({ error: "Staff sign-in required" }, { status: 401 });
  }

  return NextResponse.json(
    { bills: staffBills(slug) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
