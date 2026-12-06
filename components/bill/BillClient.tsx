"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckIcon, ChevronLeftIcon, ClockIcon, NfcIcon } from "@/components/ui";
import { computeBill, inr } from "@/lib/format";
import { readSessionToken } from "@/lib/clientSession";
import type { Bill, OrderDetail, PaymentMethod } from "@/lib/types";

type SessionPayload = {
  state: "active" | "closed" | "none";
  session: {
    id: string;
    tableCode: string;
    tableLabel: string;
    status: string;
    active: boolean;
    createdAt: string;
    expiresAt: string;
    closedReason: string | null;
  } | null;
  orders: OrderDetail[];
  bill: Bill | null;
};

const TIP_PRESETS = [0, 20, 50, 100];

export function BillClient({
  slug,
  restaurantName,
  tableCode,
  restaurantPhone,
}: {
  slug: string;
  restaurantName: string;
  tableCode: string | null;
  restaurantPhone: string;
}) {
  const [payload, setPayload] = useState<SessionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Bill | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [tip, setTip] = useState(0);
  const [customTip, setCustomTip] = useState("");
  const [waiter, setWaiter] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("upi");

  useEffect(() => {
    setToken(readSessionToken(slug));
  }, [slug]);

  const load = useCallback(
    async (quiet = false) => {
      const query = new URLSearchParams({ slug });
      const stored = token ?? readSessionToken(slug);
      if (stored) query.set("token", stored);
      try {
        const response = await fetch(`/api/session?${query.toString()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load your bill");
        const data = (await response.json()) as SessionPayload;
        setPayload(data);
        if (data.bill?.status === "paid") setReceipt(data.bill);
      } catch (cause) {
        if (!quiet) setError(cause instanceof Error ? cause.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    },
    [slug, token],
  );

  useEffect(() => {
    load();
  }, [load]);

  const bill = receipt ?? payload?.bill ?? null;
  const awaitingCash = bill?.status === "awaiting_cash";

  useEffect(() => {
    if (!awaitingCash) return;
    const timer = setInterval(() => load(true), 3500);
    return () => clearInterval(timer);
  }, [awaitingCash, load]);

  const preview = useMemo(() => {
    if (!payload?.bill || payload.bill.status !== "open") return null;
    const base = computeBill(
      payload.bill.subtotal,
      payload.bill.taxRate,
      payload.bill.serviceChargeRate,
    );
    return { ...base, tip, total: base.total + tip };
  }, [payload, tip]);

  const tokenValue = token ?? readSessionToken(slug);

  const askForBill = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, sessionToken: tokenValue ?? "" }),
      });
      const data = (await response.json()) as { bill?: Bill; error?: string };
      if (!response.ok || !data.bill) throw new Error(data.error ?? "Could not open the bill");
      setPayload((current) => (current ? { ...current, bill: data.bill! } : current));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const pay = async (simulateFailure = false) => {
    if (!bill) return;
    setBusy(true);
    setError(null);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const response = await fetch(`/api/bills/${bill.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionToken: tokenValue ?? "",
          method,
          tip,
          tipStaff: waiter,
          phone,
          consent,
          idempotencyKey,
          simulate: simulateFailure ? "failure" : undefined,
        }),
      });
      const data = (await response.json()) as {
        bill?: Bill;
        settled?: boolean;
        error?: string;
      };
      if (data.bill) {
        setPayload((current) => (current ? { ...current, bill: data.bill! } : current));
        if (data.bill.status === "paid") setReceipt(data.bill);
      }
      if (!response.ok) throw new Error(data.error ?? "Payment failed");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas px-4 pt-5">
        <div className="h-24 animate-pulse rounded-2xl bg-white" />
        <div className="mt-3 h-52 animate-pulse rounded-2xl bg-white" />
        <div className="mt-3 h-32 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (!payload) {
    return (
      <Ended
        slug={slug}
        tableCode={tableCode}
        title="We couldn't load this table"
        body={error ?? "Check your connection and try again."}
      />
    );
  }

  if (receipt) {
    return (
      <Receipt
        bill={receipt}
        slug={slug}
        restaurantName={restaurantName}
        restaurantPhone={restaurantPhone}
      />
    );
  }

  if (!payload.session) {
    return (
      <Ended
        slug={slug}
        tableCode={tableCode}
        title="This tab has no table session"
        body="Sessions are tied to the tag you tapped. Scan the NFC tag on your table, or open the demo tag, to start ordering and see the bill."
      />
    );
  }

  const session = payload.session;

  if (payload.state !== "active" && !payload.bill) {
    return (
      <Ended
        slug={slug}
        tableCode={session.tableCode}
        title="This table session has ended"
        body="The bill was settled or the table was closed, and the old session link no longer works. Scan the tag for a fresh session."
      />
    );
  }

  return (
    <div className="min-h-dvh bg-canvas pb-28">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-3 py-3 backdrop-blur">
        <Link
          href={`/r/${slug}`}
          aria-label="Back to the menu"
          className="grid h-9 w-9 place-items-center rounded-full bg-canvas text-ink"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-[16px] font-extrabold leading-tight text-ink">
            {bill ? "Your bill" : "Ask for the bill"}
          </h1>
          <p className="text-[11px] font-semibold text-muted">
            {restaurantName} · Table {session.tableCode}
          </p>
        </div>
        <span className="flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-muted">
          <NfcIcon className="h-3 w-3" />
          {session.tableCode}
        </span>
      </header>

      <div className="space-y-3 px-4 py-4">
        {awaitingCash && bill ? (
          <div className="rounded-2xl border border-brand/25 bg-brand-soft px-4 py-3.5">
            <p className="text-[13px] font-extrabold text-brand-700">
              Cash payment waiting for the server
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-brand-700/80">
              Hand {inr(bill.total)} to your server. The bill closes the moment they confirm it
              on the staff screen — this page updates by itself.
            </p>
          </div>
        ) : null}

        {!bill ? (
          <>
            <div className="card p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                Orders on this table
              </p>
              <ul className="mt-3 divide-y divide-line">
                {payload.orders.map((order) => (
                  <li key={order.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-ink">
                        {order.code} · {order.items.reduce((sum, item) => sum + item.qty, 0)} items
                      </p>
                      <p className="clamp-1 text-[11px] text-muted">
                        {order.items.map((item) => `${item.qty}× ${item.name}`).join(", ")}
                      </p>
                    </div>
                    <span className="tabular-nums text-[12.5px] font-bold text-ink">
                      {inr(order.total)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-4">
              <p className="text-[12.5px] leading-relaxed text-ink-soft">
                ZAWDX combines every order on this table into one itemised bill with GST. You
                can keep ordering before you ask — nothing is charged until you pay.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="card p-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                  Bill {bill.code}
                </p>
                <span className="text-[10.5px] font-semibold text-muted">
                  {bill.orderIds.length} order{bill.orderIds.length === 1 ? "" : "s"}
                </span>
              </div>
              <ul className="mt-3 divide-y divide-line">
                {bill.lines.map((line) => (
                  <li
                    key={`${line.orderId}-${line.menuItemId}-${line.name}`}
                    className="flex items-start justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-ink">
                        <span className="mr-1.5 text-muted">{line.qty}×</span>
                        {line.name}
                      </p>
                      <p className="text-[10.5px] text-muted">
                        Order {line.orderCode}
                        {line.notes ? ` · “${line.notes}”` : ""}
                      </p>
                    </div>
                    <span className="tabular-nums text-[12.5px] font-bold text-ink">
                      {inr(line.price * line.qty)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-2 space-y-2 border-t border-dashed border-line pt-3 text-[12.5px]">
                <div className="flex justify-between text-ink-soft">
                  <dt>Food subtotal</dt>
                  <dd className="font-semibold tabular-nums">{inr(bill.subtotal)}</dd>
                </div>
                <div className="flex justify-between text-ink-soft">
                  <dt>GST ({Math.round(bill.taxRate * 100)}%)</dt>
                  <dd className="font-semibold tabular-nums">{inr(bill.tax)}</dd>
                </div>
                {bill.serviceChargeRate > 0 ? (
                  <div className="flex justify-between text-ink-soft">
                    <dt>Service charge ({Math.round(bill.serviceChargeRate * 100)}%)</dt>
                    <dd className="font-semibold tabular-nums">{inr(bill.serviceCharge)}</dd>
                  </div>
                ) : null}
                {bill.tip > 0 ? (
                  <div className="flex justify-between text-ink-soft">
                    <dt>Waiter tip{bill.tipEntry?.staffName ? ` · ${bill.tipEntry.staffName}` : ""}</dt>
                    <dd className="font-semibold tabular-nums">{inr(bill.tip)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-dashed border-line pt-2.5 text-[14px] font-extrabold text-ink">
                  <dt>Total</dt>
                  <dd className="tabular-nums">
                    {inr(preview?.total ?? bill.subtotal + bill.tax + bill.serviceCharge + bill.tip)}
                  </dd>
                </div>
              </dl>
            </div>

            {bill.status === "open" ? (
              <>
                <div className="card p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                    Tip your waiter
                  </p>
                  <p className="mt-1 text-[11px] text-muted">
                    Optional. It is shown separately from restaurant charges.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {TIP_PRESETS.map((preset) => {
                      const active = tip === preset && customTip === "";
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setTip(preset);
                            setCustomTip("");
                          }}
                          className={`rounded-full border px-3.5 py-2 text-[12px] font-bold transition ${
                            active
                              ? "border-brand bg-brand text-white"
                              : "border-line bg-white text-ink-soft"
                          }`}
                        >
                          {preset === 0 ? "No tip" : inr(preset)}
                        </button>
                      );
                    })}
                    <div className="flex items-center rounded-full border border-line bg-white px-3">
                      <span className="text-[11px] font-bold text-muted">₹</span>
                      <input
                        value={customTip}
                        onChange={(event) => {
                          const raw = event.target.value.replace(/[^0-9]/g, "").slice(0, 4);
                          setCustomTip(raw);
                          setTip(raw ? Number(raw) : 0);
                        }}
                        inputMode="numeric"
                        placeholder="Custom"
                        aria-label="Custom tip amount"
                        className="w-[74px] bg-transparent px-1 py-2 text-[12px] font-bold tabular-nums text-ink outline-none"
                      />
                    </div>
                  </div>
                  <input
                    value={waiter}
                    onChange={(event) => setWaiter(event.target.value.slice(0, 60))}
                    placeholder="Who served you? (optional)"
                    className="mt-3 w-full rounded-xl bg-canvas px-3 py-2.5 text-[12.5px] text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-brand/40"
                  />
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                    WhatsApp receipt
                  </p>
                  <div className="mt-3 space-y-2.5">
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value.slice(0, 20))}
                      inputMode="tel"
                      placeholder="WhatsApp number (optional)"
                      className="w-full rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-brand/40"
                    />
                    <label className="flex items-start gap-2.5 text-[11.5px] leading-relaxed text-muted">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(event) => setConsent(event.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#fc8019]"
                      />
                      I agree to receive the receipt on WhatsApp on this number.
                    </label>
                    <p className="text-[10.5px] leading-relaxed text-muted">
                      WhatsApp delivery is not connected in this prototype. Your number and
                      consent are recorded with the bill so the receipt can be sent once the
                      Business API is wired.
                    </p>
                  </div>
                </div>

                <div className="card p-4">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                    Pay
                  </p>
                  <div className="mt-3 space-y-2">
                    <MethodOption
                      active={method === "upi"}
                      onSelect={() => setMethod("upi")}
                      title="UPI"
                      subtitle="Google Pay · PhonePe · Paytm"
                      badge="Simulated"
                    />
                    <MethodOption
                      active={method === "cash"}
                      onSelect={() => setMethod("cash")}
                      title="Cash at table"
                      subtitle="Your server confirms the cash"
                    />
                  </div>
                  <p className="mt-2.5 text-[10.5px] leading-relaxed text-muted">
                    UPI runs through a simulated gateway — no money moves and no gateway
                    confirmation exists. Cash bills stay open until a staff member confirms.
                  </p>
                </div>

                {error ? (
                  <p className="rounded-xl bg-bad/10 px-3 py-2.5 text-[12px] font-semibold text-bad">
                    {error}
                  </p>
                ) : null}
              </>
            ) : null}

            {bill.status === "void" ? (
              <div className="rounded-xl bg-bad/10 px-3 py-3 text-[12px] font-semibold text-bad">
                This bill was closed by staff{bill.voidReason ? `: ${bill.voidReason}` : "."} Ask
                the staff for a copy if you were charged.
              </div>
            ) : null}
          </>
        )}

        {error && bill?.status !== "open" ? (
          <p className="rounded-xl bg-bad/10 px-3 py-2.5 text-[12px] font-semibold text-bad">
            {error}
          </p>
        ) : null}
      </div>

      {!bill ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
          <div className="mx-auto w-full max-w-[520px] px-4 py-3">
            <button
              type="button"
              onClick={askForBill}
              disabled={busy || payload.state !== "active"}
              className="h-12 w-full rounded-xl bg-brand text-[13px] font-extrabold uppercase tracking-wide text-white transition active:scale-[0.99] disabled:opacity-60"
            >
              {busy ? "Opening the bill…" : "Request the bill"}
            </button>
          </div>
        </div>
      ) : null}

      {bill && bill.status === "open" ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
          <div className="mx-auto w-full max-w-[520px] px-4 py-3">
            <button
              type="button"
              onClick={() => pay(false)}
              disabled={busy}
              className="flex h-12 w-full items-center justify-between rounded-xl bg-brand px-4 text-white transition active:scale-[0.99] disabled:opacity-70"
            >
              <span className="text-[13px] font-extrabold uppercase tracking-wide">
                {method === "upi" ? "Pay with UPI" : "Pay cash at table"}
              </span>
              <span className="text-[14px] font-extrabold tabular-nums">
                {inr(preview?.total ?? bill.total)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => pay(true)}
              disabled={busy || method !== "upi"}
              className="mt-1.5 w-full text-center text-[10.5px] font-semibold text-muted underline-offset-2 hover:underline disabled:opacity-40"
            >
              Simulate a failed payment (demo)
            </button>
          </div>
        </div>
      ) : null}

      {awaitingCash ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 py-3 text-center backdrop-blur">
          <span className="inline-flex items-center gap-2 text-[12px] font-bold text-ink-soft">
            <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
            Waiting for staff to confirm {inr(bill?.total ?? 0)} in cash
          </span>
        </div>
      ) : null}
    </div>
  );
}

function MethodOption({
  active,
  onSelect,
  title,
  subtitle,
  badge,
}: {
  active: boolean;
  onSelect: () => void;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
        active ? "border-brand/60 bg-brand-soft" : "border-line bg-white"
      }`}
    >
      <span
        className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${
          active ? "border-brand" : "border-line"
        }`}
      >
        {active ? <span className="h-2 w-2 rounded-full bg-brand" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold text-ink">{title}</span>
          {badge ? (
            <span className="rounded bg-ink px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-white">
              {badge}
            </span>
          ) : null}
        </span>
        <span className="block text-[11px] text-muted">{subtitle}</span>
      </span>
    </button>
  );
}

function Ended({
  slug,
  tableCode,
  title,
  body,
}: {
  slug: string;
  tableCode: string | null;
  title: string;
  body: string;
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <div className="bg-[#0e1014] px-5 pb-7 pt-6">
        <span className="flex w-fit items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white/55">
          <NfcIcon className="h-3 w-3" />
          {tableCode ? `Table ${tableCode}` : "ZAWDX"}
        </span>
        <h1 className="mt-5 text-[25px] font-extrabold leading-tight tracking-[-0.025em] text-white">
          {title}
        </h1>
        <p className="mt-1.5 max-w-[42ch] text-[12px] leading-relaxed text-white/45">{body}</p>
      </div>
      <div className="px-4 pt-4">
        <div className="card p-4">
          <p className="text-[12.5px] leading-relaxed text-ink-soft">
            The NFC URL printed on the table never changes. Only the session behind it rotates,
            which is why an old tab or bookmark cannot order into someone else&apos;s table.
          </p>
        </div>
        <div className="mt-4 flex gap-2">
          <Link
            href={`/r/${slug}/t/${tableCode ?? "T01"}`}
            className="flex h-11 flex-1 items-center justify-center rounded-xl bg-brand text-[12.5px] font-extrabold text-white"
          >
            Tap the table tag
          </Link>
          <Link
            href={`/r/${slug}`}
            className="flex h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-[12px] font-bold text-ink-soft"
          >
            Menu
          </Link>
        </div>
      </div>
    </div>
  );
}

function Receipt({
  bill,
  slug,
  restaurantName,
  restaurantPhone,
}: {
  bill: Bill;
  slug: string;
  restaurantName: string;
  restaurantPhone: string;
}) {
  const paidAt = bill.paidAt ?? bill.updatedAt;
  return (
    <div className="min-h-dvh bg-canvas pb-8">
      <div className="relative overflow-hidden bg-[#0e1014] px-5 pb-6 pt-5 text-white">
        <div className="pointer-events-none absolute -right-16 -top-20 h-[220px] w-[220px] rounded-full bg-good/25 blur-[70px]" />
        <div className="relative flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-good">
          <CheckIcon className="h-4 w-4" />
          Paid
        </div>
        <h1 className="relative mt-3 text-[27px] font-extrabold leading-tight tracking-[-0.025em]">
          {inr(bill.total)}
        </h1>
        <p className="relative mt-1.5 text-[12px] text-white/45">
          {restaurantName} · Table {bill.tableCode} · Bill {bill.code}
        </p>
      </div>

      <div className="space-y-3 px-4 pt-4">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Receipt
            </p>
            <span className="text-[10.5px] font-semibold text-muted">
              {new Date(paidAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>
          </div>

          <ul className="mt-3 divide-y divide-line">
            {bill.lines.map((line) => (
              <li
                key={`${line.orderId}-${line.menuItemId}-${line.name}`}
                className="flex items-start justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-ink">
                    <span className="mr-1.5 text-muted">{line.qty}×</span>
                    {line.name}
                  </p>
                  <p className="text-[10.5px] text-muted">Order {line.orderCode}</p>
                </div>
                <span className="tabular-nums text-[12.5px] font-bold text-ink">
                  {inr(line.price * line.qty)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-2 space-y-2 border-t border-dashed border-line pt-3 text-[12.5px]">
            <div className="flex justify-between text-ink-soft">
              <dt>Food subtotal</dt>
              <dd className="font-semibold tabular-nums">{inr(bill.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-ink-soft">
              <dt>GST ({Math.round(bill.taxRate * 100)}%)</dt>
              <dd className="font-semibold tabular-nums">{inr(bill.tax)}</dd>
            </div>
            {bill.serviceCharge > 0 ? (
              <div className="flex justify-between text-ink-soft">
                <dt>Service charge</dt>
                <dd className="font-semibold tabular-nums">{inr(bill.serviceCharge)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-ink-soft">
              <dt>Waiter tip{bill.tipEntry?.staffName ? ` · ${bill.tipEntry.staffName}` : ""}</dt>
              <dd className="font-semibold tabular-nums">{inr(bill.tip)}</dd>
            </div>
            <div className="flex justify-between border-t border-dashed border-line pt-2.5 text-[14px] font-extrabold text-ink">
              <dt>Total paid</dt>
              <dd className="tabular-nums">{inr(bill.total)}</dd>
            </div>
          </dl>

          <div className="mt-3 rounded-xl bg-canvas px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
            <p className="font-bold text-ink-soft">
              {bill.payment?.method === "cash" ? "Cash · paid" : "UPI (simulated) · paid"}
            </p>
            <p className="mt-0.5 font-mono text-[10.5px]">{bill.payment?.reference}</p>
          </div>
        </div>

        <div className="card p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
            WhatsApp receipt
          </p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
            {bill.whatsapp.phone
              ? bill.whatsapp.consent
                ? `Saved for ${bill.whatsapp.phone}. Delivery is not connected yet, so nothing was sent.`
                : `A number was entered without consent, so no receipt will be sent.`
              : "No WhatsApp number was given for this bill."}
          </p>
        </div>

        <p className="px-1 text-[10.5px] leading-relaxed text-muted">
          This receipt is stored against the bill. Ask staff for a printed copy or call{" "}
          <a href={`tel:${restaurantPhone.replace(/\s/g, "")}`} className="font-semibold text-brand">
            {restaurantPhone}
          </a>
          . UPI in this prototype is simulated.
        </p>

        <div className="mt-1 flex gap-2">
          <Link
            href={`/r/${slug}`}
            className="flex h-11 flex-1 items-center justify-center rounded-xl bg-brand text-[12.5px] font-extrabold text-white"
          >
            Start a new order
          </Link>
          <a
            href={`tel:${restaurantPhone.replace(/\s/g, "")}`}
            className="flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-[12px] font-bold text-ink-soft"
          >
            <ClockIcon className="h-4 w-4" />
            Call
          </a>
        </div>
      </div>
    </div>
  );
}
