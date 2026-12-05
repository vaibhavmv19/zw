"use client";

import { useCart } from "@/components/cart/CartProvider";
import { VegMark } from "@/components/ui";
import type { MenuItem } from "@/lib/types";

export function MenuItemCard({ item, currency }: { item: MenuItem; currency: (n: number) => string }) {
  const { qtyOf, noteOf, setQty, setNote, mounted } = useCart();
  const qty = mounted ? qtyOf(item.id) : 0;

  return (
    <article className={`flex gap-4 px-4 py-5 ${item.available ? "" : "opacity-70"}`}>
      <div className="min-w-0 flex-1 pr-1">
        <div className="flex items-center gap-2">
          <VegMark veg={item.veg} />
          {item.bestseller ? (
            <span className="rounded bg-[#fff3e8] px-1.5 py-[2px] text-[10px] font-bold uppercase tracking-wide text-brand-700">
              Bestseller
            </span>
          ) : null}
        </div>

        <h3 className="mt-1.5 text-[15px] font-bold leading-snug text-ink">{item.name}</h3>

        <div className="mt-1 flex items-center gap-2 text-[13px] font-bold text-ink">
          {currency(item.price)}
          <span className="text-[11px] font-medium text-muted">· {item.serves}</span>
        </div>

        <p className="mt-1.5 clamp-2 text-[12.5px] leading-[1.45] text-muted">{item.description}</p>

        {qty > 0 ? (
          <input
            value={noteOf(item.id)}
            onChange={(event) => setNote(item.id, event.target.value)}
            placeholder="Add a cooking note (e.g. less spicy)"
            className="mt-2.5 w-full rounded-lg bg-canvas px-2.5 py-2 text-[12px] text-ink outline-none ring-1 ring-line placeholder:text-muted/80 focus:ring-brand/40"
          />
        ) : null}
      </div>

      <div className="w-[112px] shrink-0">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            className={`h-[112px] w-[112px] rounded-2xl object-cover shadow-sm ${
              item.available ? "" : "grayscale"
            }`}
          />
          {!item.available ? (
            <span className="absolute inset-0 grid place-items-center rounded-2xl bg-white/70 text-[11px] font-bold uppercase tracking-wide text-muted">
              Sold out
            </span>
          ) : null}
        </div>

        <div className="relative z-10 -mt-4 flex justify-center">
          {!item.available ? (
            <span className="grid h-9 w-[92px] place-items-center rounded-xl border border-line bg-white text-[12px] font-bold text-muted shadow-sm">
              Sold out
            </span>
          ) : qty > 0 ? (
            <div className="w-[92px]">
              <QtyStepper qty={qty} onDec={() => setQty(item.id, qty - 1)} onInc={() => setQty(item.id, qty + 1)} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setQty(item.id, 1)}
              className="grid h-9 w-[92px] place-items-center rounded-xl border border-line bg-white text-[12px] font-extrabold uppercase tracking-wide text-brand shadow-sm transition active:scale-95"
            >
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function QtyStepper({ qty, onDec, onInc }: { qty: number; onDec: () => void; onInc: () => void }) {
  return (
    <div className="flex h-9 items-center justify-between rounded-xl border border-brand/40 bg-white px-0.5 shadow-sm">
      <button
        type="button"
        onClick={onDec}
        aria-label="Remove one"
        className="grid h-8 w-7 place-items-center rounded-lg text-brand active:scale-90"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className="h-3 w-3">
          <path d="M5 12h14" />
        </svg>
      </button>
      <span className="text-[12px] font-extrabold tabular-nums">{qty}</span>
      <button
        type="button"
        onClick={onInc}
        aria-label="Add one"
        className="grid h-8 w-7 place-items-center rounded-lg text-brand active:scale-90"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className="h-3 w-3">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
