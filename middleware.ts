import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-table hostname entry.
 *
 * A hostname whose first label is a table (table01, t1, 01, table-3 …) opens that table's
 * own entry page, so every table can point at its own address and behave like its own site.
 * The hostname only replaces the tag URL — the server still decides which session the
 * browser joins, exactly as it does for /r/<slug>/t/<code>.
 */
const SLUG = process.env.ZAWDX_TABLE_SLUG ?? "spice-route";

function tableCodeFromHost(host: string): string | null {
  const label = host.split(":")[0].split(".")[0]?.toLowerCase() ?? "";
  if (!label || label === "www" || label === "localhost") return null;
  // A bare numeric label is an IP address or a project id, not a table.
  if (/^\d{1,3}$/.test(label)) return null;

  const match = /^(?:table|t)[-_]?0*(\d{1,2})$/.exec(label) ?? /^0*(\d{1,2})$/.exec(label);
  if (!match) return null;
  const number = Number(match[1]);
  if (!Number.isInteger(number) || number < 1 || number > 99) return null;
  return `T${String(number).padStart(2, "0")}`;
}

export function middleware(request: NextRequest) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const code = tableCodeFromHost(host);
  if (!code) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = `/r/${SLUG}/t/${code}`;
  url.search = "";
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/", "/menu"],
};
