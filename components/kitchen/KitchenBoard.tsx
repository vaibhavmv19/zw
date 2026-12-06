"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChefIcon, ClockIcon, NfcIcon } from "@/components/ui";
import { clock, inr, minutesSince, paymentLabel, STATUS_META } from "@/lib/format";
import type { StaffBillView } from "@/lib/billing";
import type { OrderDetail, OrderStatus } from "@/lib/types";

const COLUMNS: { status: OrderStatus[]; title: string; hint: string }[] = [
  { status: ["received"], title: "New orders", hint: "Accept to start" },
  { status: ["accepted", "preparing"], title: "In the kitchen", hint: "Cooking now" },
  { status: ["ready"], title: "Ready to serve", hint: "Pick up and run" },
];

const ACTIONS: Record<string, { label: string; next: string }> = {
  received: { label: "Accept", next: "accept" },
  accepted: { label: "Start cooking", next: "prepare" },
  preparing: { label: "Mark ready", next: "ready" },
  ready: { label: "Served", next: "serve" },
};

export function KitchenBoard({
  slug,
  restaurantName,
}: {
  slug: string;
  restaurantName: string;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [bills, setBills] = useState<StaffBillView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/orders?slug=${encodeURIComponent(slug)}&view=kitchen`, {
        cache: "no-store",
      });
      if (response.status === 401) {
        setExpired(true);
        return;
      }
      if (!response.ok) return;
      const data = (await response.json()) as { orders: OrderDetail[] };
      setExpired(false);
      setOrders(data.orders);
    } catch {
      /* transient network hiccup */
    } finally {
      setLoaded(true);
    }
  }, [slug]);

  const loadBills = useCallback(async () => {
    try {
      const response = await fetch(`/api/bills?slug=${encodeURIComponent(slug)}&view=staff`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as { bills: StaffBillView[] };
      setBills(data.bills);
    } catch {
      /* transient network hiccup */
    }
  }, [slug]);

  useEffect(() => {
    load();
    loadBills();
    const timer = setInterval(load, 2000);
    const billTimer = setInterval(loadBills, 4000);
    return () => {
      clearInterval(timer);
      clearInterval(billTimer);
    };
  }, [load, loadBills]);

  const act = async (order: OrderDetail, action: string) => {
    setPending(order.id);
    try {
      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (response.status === 401) {
        setExpired(true);
        return;
      }
      await load();
    } finally {
      setPending(null);
    }
  };

  const confirmCashBill = async (billId: string) => {
    setPending(billId);
    try {
      await fetch(`/api/bills/${billId}/confirm`, { method: "POST" });
      await Promise.all([load(), loadBills()]);
    } finally {
      setPending(null);
    }
  };

  const closeTable = async (sessionId: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Close this table? Any unpaid bill is voided and a fresh session opens.")
    ) {
      return;
    }
    setPending(sessionId);
    try {
      await fetch(`/api/sessions/${sessionId}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Closed by staff" }),
      });
      await Promise.all([load(), loadBills()]);
    } finally {
      setPending(null);
    }
  };

  const count = orders.length;
  const oldest = useMemo(() => {
    if (!mounted || !orders.length) return null;
    return Math.max(...orders.map((order) => minutesSince(order.createdAt)));
  }, [mounted, orders]);

  const signOut = async () => {
    await fetch("/api/staff", { method: "DELETE" });
    router.refresh();
  };

  return (
    <div className="min-h-dvh bg-[#0e1014] text-white">
      <header className="border-b border-white/10 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white">
              <ChefIcon className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[15px] font-extrabold leading-tight">Kitchen board</h1>
              <p className="text-[11px] font-medium text-white/40">{restaurantName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-wide text-white/50">
              <span className="h-1.5 w-1.5 animate-live rounded-full bg-good" />
              Live · {count} open
            </span>
            {oldest !== null && count > 0 ? (
              <span className="rounded-full border border-white/10 px-2.5 py-1.5 text-[10.5px] font-bold text-white/50">
                <ClockIcon className="mr-1 inline h-3 w-3" />
                oldest {oldest}m
              </span>
            ) : null}
            <Link
              href={`/admin/${slug}`}
              className="rounded-full border border-white/10 px-2.5 py-1.5 text-[10.5px] font-bold text-white/50 hover:text-white"
            >
              Owner
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-full border border-white/10 px-2.5 py-1.5 text-[10.5px] font-bold text-white/50 hover:text-white"
            >
              Lock
            </button>
          </div>
        </div>
      </header>

      {expired ? (
        <div className="mx-auto max-w-md px-5 py-24 text-center">
          <h2 className="text-[18px] font-extrabold">Session ended</h2>
          <p className="mt-1.5 text-[12.5px] text-white/45">
            The staff PIN is needed again to see live tickets.
          </p>
          <button
            type="button"
            onClick={() => router.refresh()}
            className="mt-5 rounded-full bg-brand px-5 py-2.5 text-[12.5px] font-bold text-white"
          >
            Enter PIN
          </button>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          {bills.length > 0 ? (
            <section className="mb-4 rounded-2xl bg-white/[0.03] p-3">
              <div className="flex items-baseline justify-between px-1 pb-2.5">
                <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-white/60">
                  Bills & tables
                </h2>
                <span className="text-[11px] font-bold text-white/35">
                  {bills.filter((row) => row.bill.status === "awaiting_cash").length} cash ·{" "}
                  {bills.length} open
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {bills.map(({ bill, sessionId, tableCode }) => (
                  <article
                    key={bill.id}
                    className={`rounded-xl border bg-[#15171d] p-3 ${
                      bill.status === "awaiting_cash" ? "border-brand/40" : "border-white/10"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-extrabold leading-none">
                          {tableCode} · {bill.code}
                        </p>
                        <p className="mt-1 text-[10.5px] font-semibold text-white/40">
                          {bill.orderIds.length} orders ·{" "}
                          {bill.lines.reduce((sum, line) => sum + line.qty, 0)} items
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-1.5 py-1 text-[10px] font-bold ${
                          bill.status === "awaiting_cash"
                            ? "bg-brand/15 text-brand"
                            : "bg-white/10 text-white/55"
                        }`}
                      >
                        {bill.status === "awaiting_cash" ? "Cash" : "Open"}
                      </span>
                    </div>
                    <p className="mt-2 text-[15px] font-extrabold tabular-nums">
                      {inr(bill.total)}
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      {bill.status === "awaiting_cash" ? (
                        <button
                          type="button"
                          onClick={() => confirmCashBill(bill.id)}
                          disabled={pending === bill.id}
                          className="h-9 flex-1 rounded-lg bg-brand text-[11px] font-extrabold uppercase tracking-wide text-white transition active:scale-[0.98] disabled:opacity-50"
                        >
                          {pending === bill.id ? "…" : "Confirm cash"}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => closeTable(sessionId)}
                        disabled={pending === sessionId}
                        className="h-9 rounded-lg border border-white/10 px-2.5 text-[10.5px] font-bold text-white/45 hover:text-white disabled:opacity-50"
                      >
                        Close table
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-3">
            {COLUMNS.map((column) => {
              const columnOrders = orders.filter((order) => column.status.includes(order.status));
              return (
                <section key={column.title} className="rounded-2xl bg-white/[0.03] p-3">
                  <div className="flex items-baseline justify-between px-1 pb-2.5">
                    <h2 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-white/60">
                      {column.title}
                    </h2>
                    <span className="text-[11px] font-bold text-white/35">
                      {columnOrders.length} · {column.hint}
                    </span>
                  </div>

                  {!loaded ? (
                    <div className="space-y-2">
                      {[0, 1].map((key) => (
                        <div key={key} className="h-28 animate-pulse rounded-xl bg-white/[0.04]" />
                      ))}
                    </div>
                  ) : columnOrders.length === 0 ? (
                    <div className="grid h-24 place-items-center rounded-xl border border-dashed border-white/10 text-[11.5px] font-semibold text-white/25">
                      Nothing here
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {columnOrders.map((order) => {
                        const action = ACTIONS[order.status];
                        const wait = mounted ? minutesSince(order.createdAt) : 0;
                        const late = wait >= 12 && order.status !== "ready";
                        return (
                          <article
                            key={order.id}
                            className={`rounded-xl border bg-[#15171d] p-3 ${
                              late ? "border-bad/40" : "border-white/10"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-[14px] font-extrabold leading-none">
                                  {order.code}
                                </p>
                                <p className="mt-1 flex items-center gap-1 text-[10.5px] font-semibold text-white/40">
                                  <NfcIcon className="h-3 w-3" />
                                  {order.tableCode} · {order.tableLabel}
                                </p>
                              </div>
                              <span
                                className={`rounded-md px-1.5 py-1 text-[10px] font-bold tabular-nums ${
                                  late ? "bg-bad/15 text-bad" : "bg-white/10 text-white/55"
                                }`}
                              >
                                {wait}m
                              </span>
                            </div>

                            <ul className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5">
                              {order.items.map((item) => (
                                <li key={item.id} className="text-[11.5px] leading-snug">
                                  <span className="font-extrabold text-brand">{item.qty}×</span>{" "}
                                  <span className="font-semibold text-white/85">{item.name}</span>
                                  {item.notes ? (
                                    <p className="pl-4 text-[10.5px] text-white/40">
                                      ↳ {item.notes}
                                    </p>
                                  ) : null}
                                </li>
                              ))}
                            </ul>

                            {order.notes ? (
                              <p className="mt-2 rounded-lg bg-brand/10 px-2 py-1.5 text-[10.5px] font-medium text-brand">
                                Note: {order.notes}
                              </p>
                            ) : null}

                            <div className="mt-2.5 flex items-center justify-between text-[10px] font-semibold text-white/40">
                              <span>{clock(order.createdAt)}</span>
                              <span>{paymentLabel(order.paymentMethod, order.paymentStatus)}</span>
                            </div>

                            <div className="mt-2.5 flex gap-1.5">
                              {action ? (
                                <button
                                  type="button"
                                  onClick={() => act(order, action.next)}
                                  disabled={pending === order.id}
                                  className="h-9 flex-1 rounded-lg bg-brand text-[11.5px] font-extrabold uppercase tracking-wide text-white transition active:scale-[0.98] disabled:opacity-50"
                                >
                                  {pending === order.id ? "…" : action.label}
                                </button>
                              ) : null}
                              {order.status === "received" || order.status === "accepted" ? (
                                <button
                                  type="button"
                                  onClick={() => act(order, "cancel")}
                                  disabled={pending === order.id}
                                  className="h-9 rounded-lg border border-white/10 px-2.5 text-[10.5px] font-bold text-white/40 hover:text-bad disabled:opacity-50"
                                >
                                  Cancel
                                </button>
                              ) : null}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <p className="mt-5 text-center text-[10.5px] text-white/25">
            {STATUS_META.received.customer} · the board refreshes every 2 seconds.
          </p>
        </div>
      )}
    </div>
  );
}
