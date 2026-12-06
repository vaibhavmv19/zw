import { NextResponse } from "next/server";
import { sharedStore, syncDb } from "@/lib/db";
import { activeOrders, createOrder, getRestaurant, recentOrders } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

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

  const view = url.searchParams.get("view");
  const orders =
    view === "all" ? recentOrders(restaurant.id) : activeOrders(restaurant.id);

  // On Vercel without a shared store every instance has its own demo data: tickets the board
  // shows can be missing from the instance that answers the next request. Tell the board.
  const perInstanceStore = process.env.VERCEL === "1" && !sharedStore();

  return NextResponse.json(
    { orders, perInstanceStore },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  await syncDb();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const result = await createOrder({
    slug: String(payload.slug ?? ""),
    sessionToken: String(payload.sessionToken ?? ""),
    guestName: typeof payload.guestName === "string" ? payload.guestName : "",
    guestPhone: typeof payload.guestPhone === "string" ? payload.guestPhone : "",
    notes: typeof payload.notes === "string" ? payload.notes : "",
    items: Array.isArray(payload.items)
      ? (payload.items as Record<string, unknown>[]).map((line) => ({
          menuItemId: String(line.menuItemId ?? ""),
          qty: Number(line.qty ?? 0),
          notes: typeof line.notes === "string" ? line.notes : "",
        }))
      : [],
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ order: result.order }, { status: 201 });
}
