"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { rememberOrder, useCart } from "@/components/cart/CartProvider";
import { CheckIcon, ChevronLeftIcon, NfcIcon } from "@/components/ui";
import { computeBill, inr } from "@/lib/format";
import type { OrderDetail, PaymentMethod } from "@/lib/types";

export function CheckoutForm({
  slug,
  restaurantName,
  tableCode,
  zone,
}: {
  slug: string;
  restaurantName: string;
  tableCode: string | null;
  zone: string | null;
}) {
  const router = useRouter();
  const { mounted, lines, subtotal, clear } = useCart();
  const bill = computeBill(subtotal);

  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [phase, setPhase] = useState<"idle" | "verifying" | "placing">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGuestName(window.localStorage.getItem("zawdx_guest_name") ?? "");
    setGuestPhone(window.localStorage.getItem("zawdx_guest_phone") ?? "");
  }, []);

  const busy = phase !== "idle";

  const placeOrder = async () => {
    if (!tableCode) {
      setError("Scan the tag on your table to attach an order to it.");
      return;
    }
    if (!lines.length) return;

    setError(null);

    try {
      if (method === "upi") {
        setPhase("verifying");
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
      setPhase("placing");

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          tableCode,
          guestName,
          guestPhone,
          notes,
          paymentMethod: method,
          items: lines.map((line) => ({
            menuItemId: line.item.id,
            qty: line.qty,
            notes: line.notes,
          })),
        }),
      });

      const data = (await response.json()) as { order?: OrderDetail; error?: string };
      if (!response.ok || !data.order) {
        throw new Error(data.error ?? "Could not place the order");
      }

      try {
        window.localStorage.setItem("zawdx_guest_name", guestName);
        window.localStorage.setItem("zawdx_guest_phone", guestPhone);
      } catch {
        /* ignore */
      }

      clear();
      rememberOrder(slug, data.order.id);
      router.replace(`/r/${slug}/order/${data.order.id}`);
    } catch (cause) {
      setPhase("idle");
      setError(cause instanceof Error ? cause.message : "Something went wrong");
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-dvh bg-canvas px-4 py-6">
        <div className="h-28 animate-pulse rounded-2xl bg-white" />
        <div className="mt-3 h-64 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas pb-28">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-3 py-3 backdrop-blur">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Go back to cart"
          className="grid h-9 w-9 place-items-center rounded-full bg-canvas text-ink"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-[16px] font-extrabold leading-tight text-ink">Checkout</h1>
          <p className="text-[11px] font-semibold text-muted">{restaurantName}</p>
        </div>
      </header>

      {lines.length === 0 ? (
        <div className="px-6 py-20 text-center">
          <h2 className="text-[17px] font-extrabold text-ink">Nothing to check out</h2>
          <p className="mt-1 text-[13px] text-muted">Your cart is empty right now.</p>
          <Link
            href={`/r/${slug}${tableCode ? `?table=${tableCode}` : ""}`}
            className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold text-white"
          >
            Back to the menu
          </Link>
        </div>
      ) : (
        <div className="space-y-3 px-4 py-4">
          {/* table */}
          {tableCode ? (
            <div className="flex items-center gap-3 rounded-2xl border border-brand/25 bg-brand-soft px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand text-white">
                <NfcIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-extrabold text-brand-700">Table {tableCode}</p>
                <p className="text-[11px] font-medium text-brand-700/70">
                  {zone ?? "Dine-in"} · tag recognised
                </p>
              </div>
              <CheckIcon className="h-4 w-4 text-good" />
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-white px-4 py-3">
              <p className="text-[13px] font-extrabold text-ink">No table tag linked</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
                The kitchen needs a table to deliver to. Scan the NFC tag on your table, or use
                the demo tag below.
              </p>
              <Link
                href={`/r/${slug}/t/T04`}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[11.5px] font-bold text-white"
              >
                <NfcIcon className="h-3.5 w-3.5" />
                Tap demo table T04
              </Link>
            </div>
          )}

          {/* summary */}
          <div className="card p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Order summary
            </p>
            <ul className="mt-3 space-y-2.5">
              {lines.map((line) => (
                <li key={line.item.id} className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={line.item.image}
                    alt={line.item.name}
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="clamp-1 text-[12.5px] font-bold text-ink">
                      {line.item.name}
                    </p>
                    <p className="text-[11px] text-muted">Qty {line.qty}</p>
                    {line.notes ? (
                      <p className="clamp-1 text-[10.5px] font-medium text-brand-700">
                        “{line.notes}”
                      </p>
                    ) : null}
                  </div>
                  <span className="text-[12.5px] font-bold tabular-nums text-ink">
                    {inr(line.item.price * line.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href={`/r/${slug}/cart`}
              className="mt-3 inline-block text-[11.5px] font-bold text-brand"
            >
              Edit cart
            </Link>
          </div>

          {/* guest details */}
          <div className="card p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Your details
            </p>
            <div className="mt-3 space-y-2.5">
              <input
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                placeholder="Name (optional)"
                className="w-full rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-brand/40"
              />
              <input
                value={guestPhone}
                onChange={(event) => setGuestPhone(event.target.value)}
                inputMode="tel"
                placeholder="Phone for the bill (optional)"
                className="w-full rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-brand/40"
              />
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value.slice(0, 240))}
                rows={2}
                placeholder="Anything the kitchen should know? Allergies, less spice…"
                className="w-full resize-none rounded-xl bg-canvas px-3 py-2.5 text-[13px] text-ink outline-none ring-1 ring-line placeholder:text-muted focus:ring-brand/40"
              />
            </div>
          </div>

          {/* payment */}
          <div className="card p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Payment
            </p>
            <div className="mt-3 space-y-2">
              <PaymentOption
                active={method === "upi"}
                onSelect={() => setMethod("upi")}
                title="UPI"
                subtitle="Google Pay · PhonePe · Paytm"
                badge="Simulated"
              />
              <PaymentOption
                active={method === "cash"}
                onSelect={() => setMethod("cash")}
                title="Cash at table"
                subtitle="Settle with the server after your meal"
              />
            </div>
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-muted">
              Online payments are a prototype simulation — no money moves. Cash orders are
              marked paid when the table is closed.
            </p>
          </div>

          {/* bill */}
          <div className="card p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Bill details
            </p>
            <dl className="mt-3 space-y-2 text-[12.5px]">
              <div className="flex justify-between text-ink-soft">
                <dt>Item total</dt>
                <dd className="font-semibold tabular-nums">{inr(bill.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-ink-soft">
                <dt>GST (5%)</dt>
                <dd className="font-semibold tabular-nums">{inr(bill.tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-line pt-2.5 text-[13.5px] font-extrabold text-ink">
                <dt>To pay</dt>
                <dd className="tabular-nums">{inr(bill.total)}</dd>
              </div>
            </dl>
          </div>

          {error ? (
            <p className="rounded-xl bg-bad/10 px-3 py-2.5 text-[12px] font-semibold text-bad">
              {error}
            </p>
          ) : null}
        </div>
      )}

      {lines.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
          <div className="mx-auto w-full max-w-[520px] px-4 py-3">
            <button
              type="button"
              onClick={placeOrder}
              disabled={busy}
              className="flex h-12 w-full items-center justify-between rounded-xl bg-brand px-4 text-white shadow-[0_10px_24px_-12px_rgba(252,128,25,0.95)] transition active:scale-[0.99] disabled:opacity-70"
            >
              <span className="text-[13px] font-extrabold uppercase tracking-wide">
                {method === "upi" ? "Pay & place order" : "Place order"}
              </span>
              <span className="text-[14px] font-extrabold tabular-nums">{inr(bill.total)}</span>
            </button>
          </div>
        </div>
      ) : null}

      {busy ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/80 px-8 backdrop-blur-sm">
          <div className="w-full max-w-[300px] text-center text-white">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-[3px] border-white/20 border-t-brand" />
            <p className="mt-5 text-[15px] font-extrabold">
              {phase === "verifying" ? "Confirming UPI payment" : "Sending to the kitchen"}
            </p>
            <p className="mt-1.5 text-[12px] text-white/55">
              {phase === "verifying"
                ? "Simulated gateway · no real money moves"
                : `Table ${tableCode ?? "—"} · please keep this open`}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PaymentOption({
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
