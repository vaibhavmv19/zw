"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { forgetOrder, rememberOrder } from "@/components/cart/CartProvider";
import { CheckIcon, ClockIcon, NfcIcon } from "@/components/ui";
import { saveOrderSnapshot } from "@/lib/clientSession";
import { clock, inr, paymentLabel, STATUS_FLOW, STATUS_META } from "@/lib/format";
import type { OrderDetail } from "@/lib/types";

export function OrderTracker({
  slug,
  restaurantName,
  phone,
  initialOrder,
  initialLive = true,
}: {
  slug: string;
  restaurantName: string;
  phone: string;
  initialOrder: OrderDetail;
  /** False when the first paint came from the copy saved on this phone. */
  initialLive?: boolean;
}) {
  const [order, setOrder] = useState<OrderDetail>(initialOrder);
  const [pulse, setPulse] = useState(false);
  const [live, setLive] = useState(initialLive);

  useEffect(() => {
    rememberOrder(slug, initialOrder.id);
  }, [slug, initialOrder.id]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const load = async () => {
      try {
        const response = await fetch(`/api/orders/${initialOrder.id}`, { cache: "no-store" });
        if (!response.ok) throw new Error("not found");
        const data = (await response.json()) as { order: OrderDetail };
        if (cancelled) return;
        setLive(true);
        saveOrderSnapshot(slug, data.order);
        setOrder((previous) => {
          if (previous.status !== data.order.status) setPulse(true);
          return data.order;
        });
      } catch {
        /* keep the last known state */
      }
      if (cancelled) return;
      timer = setTimeout(load, 2500);
    };

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [initialOrder.id, slug]);

  useEffect(() => {
    if (!pulse) return;
    const timeout = setTimeout(() => setPulse(false), 900);
    return () => clearTimeout(timeout);
  }, [pulse]);

  const meta = STATUS_META[order.status];
  const active = ["received", "accepted", "preparing", "ready"].includes(order.status);
  const finished = order.status === "served" || order.status === "cancelled";

  useEffect(() => {
    if (finished) forgetOrder(slug);
  }, [finished, slug]);

  const currentIndex = order.status === "cancelled" ? -1 : STATUS_FLOW.indexOf(order.status);
  const reachedSet = new Set(order.statusHistory.map((event) => event.status));

  return (
    <div className="min-h-dvh bg-canvas pb-28">
      {/* status hero */}
      <div className="relative overflow-hidden bg-[#0e1014] px-5 pb-6 pt-5 text-white">
        <div
          className={`pointer-events-none absolute -right-16 -top-20 h-[220px] w-[220px] rounded-full blur-[70px] ${
            order.status === "cancelled" ? "bg-bad/30" : "bg-brand/30"
          }`}
        />

        <div className="relative flex items-center justify-between">
          <Link
            replace
            href={`/r/${slug}?table=${order.tableCode}`}
            className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45"
          >
            ← {restaurantName}
          </Link>
          <span className="flex items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white/60">
            <NfcIcon className="h-3 w-3" />
            Table {order.tableCode}
          </span>
        </div>

        <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
          Order {order.code}
        </p>
        <h1
          className={`relative mt-1 text-[27px] font-extrabold leading-tight tracking-[-0.025em] ${
            pulse ? "animate-pop" : ""
          }`}
        >
          {meta.customer}
        </h1>
        <p className="relative mt-1.5 text-[12px] text-white/45">
          Placed at {clock(order.createdAt)}
          {active ? " · updates live, no refresh needed" : ""}
        </p>

        {active ? (
          <div className="relative mt-4 flex items-center gap-2 text-[11px] font-semibold text-white/55">
            <span className="relative flex h-2 w-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-brand/70" />
              <span className="relative h-2 w-2 rounded-full bg-brand" />
            </span>
            Live from the kitchen
          </div>
        ) : null}
      </div>

      {!live ? (
        <div className="px-4 pt-4">
          <div className="rounded-xl border border-brand/25 bg-brand-soft px-3 py-2.5">
            <p className="text-[11.5px] font-extrabold text-brand-700">
              Saved copy on this phone
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-brand-700/80">
              Showing the order you placed. Live kitchen updates resume as soon as the server
              answers again.
            </p>
          </div>
        </div>
      ) : null}

      <div className="px-4 pt-4">
        {/* timeline */}
        <div className="card p-4">
          {order.status === "cancelled" ? (
            <div className="rounded-xl bg-bad/10 px-3 py-3 text-[12.5px] font-semibold text-bad">
              This order was cancelled. Please speak to the staff if you were charged.
            </div>
          ) : (
            <ol className="space-y-0">
              {STATUS_FLOW.map((status, index) => {
                const done = index <= currentIndex || reachedSet.has(status);
                const current = index === currentIndex;
                const isLast = index === STATUS_FLOW.length - 1;
                return (
                  <li key={status} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition ${
                          done
                            ? "border-brand bg-brand text-white"
                            : "border-line bg-white text-muted"
                        }`}
                      >
                        {done ? (
                          <CheckIcon className="h-3 w-3" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-line" />
                        )}
                      </span>
                      {!isLast ? (
                        <span
                          className={`my-0.5 h-6 w-[2px] ${
                            index < currentIndex ? "bg-brand" : "bg-line"
                          }`}
                        />
                      ) : null}
                    </div>
                    <div className={`pb-1 ${isLast ? "" : "pb-2"}`}>
                      <p
                        className={`text-[13px] ${
                          current
                            ? "font-extrabold text-ink"
                            : done
                              ? "font-bold text-ink-soft"
                              : "font-semibold text-muted"
                        }`}
                      >
                        {STATUS_META[status].short}
                        {current ? (
                          <span className="ml-2 rounded bg-brand-soft px-1.5 py-[1px] text-[9.5px] font-bold uppercase tracking-wide text-brand-700">
                            Now
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[11px] leading-relaxed text-muted">
                        {STATUS_META[status].customer}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* items */}
        <div className="card mt-3 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Your order
            </p>
            <span className="text-[10.5px] font-semibold text-muted">
              {order.items.reduce((sum, item) => sum + item.qty, 0)} items
            </span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-ink">
                    <span className="mr-1.5 text-muted">{item.qty}×</span>
                    {item.name}
                  </p>
                  {item.notes ? (
                    <p className="mt-0.5 text-[10.5px] font-medium text-brand-700">
                      “{item.notes}”
                    </p>
                  ) : null}
                </div>
                <span className="tabular-nums text-[12.5px] font-bold text-ink">
                  {inr(item.price * item.qty)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-2 space-y-1.5 border-t border-dashed border-line pt-3 text-[12px]">
            <div className="flex justify-between text-muted">
              <dt>Item total</dt>
              <dd className="tabular-nums">{inr(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-muted">
              <dt>GST (5%)</dt>
              <dd className="tabular-nums">{inr(order.tax)}</dd>
            </div>
            <div className="flex justify-between text-[13px] font-extrabold text-ink">
              <dt>Total</dt>
              <dd className="tabular-nums">{inr(order.total)}</dd>
            </div>
          </dl>
        </div>

        {/* payment */}
        <div className="card mt-3 flex items-center justify-between gap-3 p-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              Payment
            </p>
            <p className="mt-1 text-[12.5px] font-bold text-ink">
              {paymentLabel(order.paymentMethod, order.paymentStatus)}
            </p>
          </div>
          <span className="rounded-full border border-line px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted">
            {order.payment?.simulated ? "Simulated" : "On the bill"}
          </span>
        </div>

        {order.notes ? (
          <div className="mt-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wide text-muted">
              Note to the kitchen
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{order.notes}</p>
          </div>
        ) : null}

        <div className="mt-4">
          <Link
            replace
            href={`/r/${slug}?table=${order.tableCode}`}
            className="flex h-11 w-full items-center justify-center rounded-xl border border-line bg-white text-[12.5px] font-bold text-ink-soft"
          >
            Order something else
          </Link>
        </div>

        {!active && order.status === "served" ? (
          <p className="mt-4 text-center text-[11.5px] font-semibold text-good">
            Served. Ask for the bill whenever you&apos;re ready.
          </p>
        ) : null}
      </div>

      {/* one thumb-reachable action bar for the whole table */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[520px] items-center gap-2 px-4 py-3">
          <Link
            replace
            href={`/r/${slug}/bill`}
            className="flex h-12 flex-1 items-center justify-between rounded-xl bg-brand px-4 text-white shadow-[0_10px_24px_-14px_rgba(252,128,25,0.95)]"
          >
            <span className="text-[13px] font-extrabold uppercase tracking-wide">
              Request the bill
            </span>
            <span className="text-[10.5px] font-bold text-white/80">
              Table {order.tableCode} · one bill
            </span>
          </Link>
          <a
            href={`tel:${phone.replace(/\s/g, "")}`}
            aria-label="Call the restaurant"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-white text-[10.5px] font-extrabold uppercase tracking-wide text-ink-soft"
          >
            Call
          </a>
        </div>
      </div>
    </div>
  );
}
