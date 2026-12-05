import { NextResponse } from "next/server";
import { getRestaurant } from "@/lib/orders";
import { STAFF_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const slug = String(payload.slug ?? "");
  const pin = String(payload.pin ?? "");
  const role = payload.role === "kitchen" ? "kitchen" : "owner";

  const restaurant = getRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }
  if (pin !== restaurant.staffPin) {
    return NextResponse.json({ error: "That PIN does not match" }, { status: 401 });
  }

  const response = NextResponse.json({ role });
  response.cookies.set(STAFF_COOKIE, `${slug}|${role}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(STAFF_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
