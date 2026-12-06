import { NextResponse } from "next/server";
import { payBill } from "@/lib/billing";
import { syncDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Pay the combined bill. UPI is simulated; cash waits for staff confirmation. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await syncDb();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const payload = body as Record<string, unknown>;
  const result = await payBill({
    billId: id,
    sessionToken: String(payload.sessionToken ?? ""),
    method: payload.method === "cash" ? "cash" : "upi",
    tip: Number(payload.tip ?? 0),
    tipStaff: String(payload.tipStaff ?? ""),
    phone: String(payload.phone ?? ""),
    consent: Boolean(payload.consent),
    idempotencyKey: String(payload.idempotencyKey ?? ""),
    simulateFailure: payload.simulate === "failure",
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, bill: result.bill ?? null },
      { status: result.status },
    );
  }

  return NextResponse.json({ bill: result.bill, settled: result.settled });
}
