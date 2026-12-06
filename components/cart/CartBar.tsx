"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { recallOrder, useCart } from "@/components/cart/CartProvider";
import { inr, STATUS_META } from "@/lib/format";
import type { OrderDetail } from "@/lib/types";

export function CartBar({ slug }: { slug: string }) {
  const { mounted, count, subtotal } = useCart();
  if (!mounted || count === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30">
      <div className="pointer-events-auto mx-auto w-full max-w-[520px] px-3 pb-3">
        <Link
          replace
          href={`/r/${slug}/cart`}
          className="flex items-center justify-between gap-3 rounded-2xl bg-brand px-4 py-3 text-white shadow-[0_14px_30px_-12px_rgba(252,128,25,0.9)] transition active:scale-[0.99]"
        >
          <span className="text-[12px] font-semibold leading-tight text-white/85">
            {count} {count === 1 ? "item" : "items"}
            <span className="block text-[14px] font-extrabold text-white">{inr(subtotal)}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide">
            View cart
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
          </span>
        </Link>
      </div>
    </div>
  );
}

export function ActiveOrderPill({ slug }: { slug: string }) {
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const { mounted } = useCart();

  useEffect(() => {
    if (!mounted) return;
    const id = recallOrder(slug);
    if (!id) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const load = async () => {
      try {
        const response = await fetch(`/api/orders/${id}`, { cache: "no-store" });
        if (!response.ok) throw new Error("not found");
        const data = (await response.json()) as { order: OrderDetail };
        if (cancelled) return;
        const live = ["received", "accepted", "preparing", "ready"].includes(data.order.status);
        setOrder(live ? data.order : null);
        if (live) timer = setTimeout(load, 4000);
      } catch {
        if (!cancelled) setOrder(null);
      }
    };

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mounted, slug]);

  if (!order) return null;

  return (
    <div className="px-4 pb-1 pt-2">
      <Link
        replace
        href={`/r/${slug}/order/${order.id}`}
        className="flex items-center gap-3 rounded-xl border border-brand/25 bg-brand-soft px-3 py-2.5"
      >
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand/60" />
          <span className="relative h-2 w-2 rounded-full bg-brand" />
        </span>
        <span className="flex-1 text-[12px] font-semibold text-brand-700">
          Order {order.code} · {STATUS_META[order.status].short.toLowerCase()}
        </span>
        <span className="text-[12px] font-extrabold text-brand-700">Track →</span>
      </Link>
    </div>
  );
}
