import { NextResponse } from "next/server";
import { syncDb } from "@/lib/db";
import { findTable, getRestaurant } from "@/lib/orders";
import { openTableSession } from "@/lib/sessions";
import { SESSION_COOKIE, TABLE_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * The permanent NFC URL lands here. The tag only identifies the table; the server decides
 * which dining session the browser joins and hands back a temporary token.
 */
export async function POST(request: Request) {
  await syncDb();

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

  const session = await openTableSession(restaurant.id, table);

  const response = NextResponse.json({
    table,
    session: {
      id: session.id,
      token: session.token,
      tableCode: session.tableCode,
      tableLabel: session.tableLabel,
      expiresAt: session.expiresAt,
    },
  });

  response.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 6,
  });
  response.cookies.set(TABLE_COOKIE, table.code, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 6,
  });
  return response;
}
