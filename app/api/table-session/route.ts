import { NextResponse } from "next/server";
import { findTable, getRestaurant } from "@/lib/orders";
import { TABLE_COOKIE } from "@/lib/session";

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
  const code = String(payload.code ?? "");

  const restaurant = getRestaurant(slug);
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
  }

  const table = findTable(restaurant.id, code);
  if (!table) {
    return NextResponse.json({ error: "Unknown table tag" }, { status: 404 });
  }

  const response = NextResponse.json({ table });
  response.cookies.set(TABLE_COOKIE, table.code, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 6,
  });
  return response;
}
