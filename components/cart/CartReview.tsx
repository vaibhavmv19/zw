"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/CartProvider";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon, NfcIcon, Stepper, VegMark } from "@/components/ui";
import { computeBill, inr } from "@/lib/format";

export function CartReview({
  slug,
  tableCode,
  zone,
}: {
  slug: string;
  tableCode: string | null;
  zone: string | null;
}) {
  const { mounted, lines, setQty, setNote, subtotal } = useCart();
  const router = useRouter();
  const bill = computeBill(subtotal);

  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-3 py-3 backdrop-blur">
        <button
          type="button"
          onClick={() =>
            router.replace(`/r/${slug}${tableCode ? `?table=${tableCode}` : ""}`)
          }
          aria-label="Back to the menu"
          className="grid h-9 w-9 place-items-center rounded-full bg-canvas text-ink"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-[16px] font-extrabold leading-tight text-ink">Your cart</h1>
          {tableCode ? (
            <p className="flex items-center gap-1 text-[11px] font-semibold text-muted">
              <NfcIcon className="h-3 w-3" /> Table {tableCode}
              {zone ? ` · ${zone}` : ""}
            </p>
          ) : null}
        </div>
      </header>

      {!mounted ? (
        <div className="space-y-3 px-4 py-5">
          {[0, 1, 2].map((key) => (
            <div key={key} className="h-16 animate-pulse rounded-xl bg-canvas" />
          ))}
        </div>
      ) : lines.length === 0 ? (
        <div className="px-6 py-20 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} className="h-7 w-7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 7h12l-1.2 11.1a2 2 0 01-2 1.9H9.2a2 2 0 01-2-1.9L6 7zM9 7a3 3 0 016 0" />
            </svg>
          </div>
          <h2 className="mt-4 text-[17px] font-extrabold text-ink">Your cart is empty</h2>
          <p className="mt-1 text-[13px] text-muted">
            Add a couple of dishes from the menu to get started.
          </p>
          <Link
            href={`/r/${slug}${tableCode ? `?table=${tableCode}` : ""}`}
            className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold text-white"
          >
            Browse the menu
          </Link>
        </div>
      ) : (
        <>
          <div className="divide-y divide-line">
            {lines.map(({ item, qty, notes }) => (
              <div key={item.id} className="flex gap-3 px-4 py-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt={item.name}
                  className="h-14 w-14 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <VegMark veg={item.veg} />
                    <p className="clamp-1 text-[13.5px] font-bold text-ink">{item.name}</p>
                  </div>
                  <p className="mt-0.5 text-[12.5px] font-bold text-ink-soft">
                    {inr(item.price * qty)}
                    <span className="ml-1 font-medium text-muted">· {inr(item.price)} each</span>
                  </p>
                  <input
                    value={notes}
                    onChange={(event) => setNote(item.id, event.target.value)}
                    placeholder="Add a note"
                    className="mt-1.5 w-full rounded-md bg-canvas px-2 py-1.5 text-[11.5px] text-ink outline-none ring-1 ring-line placeholder:text-muted/80 focus:ring-brand/40"
                  />
                  <button
                    type="button"
                    onClick={() => setQty(item.id, 0)}
                    className="mt-1.5 text-[11px] font-semibold text-muted underline underline-offset-2"
                  >
                    Remove
                  </button>
                </div>
                <div className="w-[92px] shrink-0 self-start">
                  <Stepper
                    qty={qty}
                    onDec={() => setQty(item.id, qty - 1)}
                    onInc={() => setQty(item.id, qty + 1)}
                    className="h-8"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 py-3">
            <Link
              replace
              href={`/r/${slug}${tableCode ? `?table=${tableCode}` : ""}`}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-brand/40 py-2.5 text-[12.5px] font-bold text-brand"
            >
              + Add more items
            </Link>
          </div>

          <div className="mx-4 rounded-2xl bg-canvas p-4">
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
              <div className="flex justify-between text-ink-soft">
                <dt>Service charge</dt>
                <dd className="font-semibold text-good">Waived</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-line pt-2.5 text-[13.5px] font-extrabold text-ink">
                <dt>To pay</dt>
                <dd className="tabular-nums">{inr(bill.total)}</dd>
              </div>
            </dl>
          </div>

          <div className="sticky bottom-0 mt-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
            <Link
              replace
              href={`/r/${slug}/checkout${tableCode ? `?table=${tableCode}` : ""}`}
              className="flex h-12 items-center justify-between rounded-xl bg-brand px-4 text-white shadow-[0_10px_24px_-12px_rgba(252,128,25,0.95)] transition active:scale-[0.99]"
            >
              <span className="text-[13px] font-extrabold uppercase tracking-wide">
                Proceed to checkout
              </span>
              <span className="text-[14px] font-extrabold tabular-nums">{inr(bill.total)}</span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
