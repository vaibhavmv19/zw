"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChartIcon, CheckIcon, ChefIcon, CopyIcon, NfcIcon } from "@/components/ui";
import { inr, STATUS_META } from "@/lib/format";
import type { Category, DiningTable, MenuItem, OrderDetail } from "@/lib/types";

type Tab = "menu" | "tables" | "reports";

export function AdminConsole({
  slug,
  restaurantName,
  categories,
  initialItems,
  tables,
  initialOrders,
}: {
  slug: string;
  restaurantName: string;
  categories: Category[];
  initialItems: MenuItem[];
  tables: DiningTable[];
  initialOrders: OrderDetail[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("menu");
  const [items, setItems] = useState(initialItems);
  const [orders] = useState(initialOrders);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const flash = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2200);
  };

  const patchItem = async (item: MenuItem, patch: { price?: number; available?: boolean }) => {
    setBusy(item.id);
    try {
      const response = await fetch(`/api/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (response.status === 401) {
        router.refresh();
        return;
      }
      const data = (await response.json()) as { item?: MenuItem; error?: string };
      if (!response.ok || !data.item) throw new Error(data.error ?? "Could not save");
      setItems((current) => current.map((row) => (row.id === item.id ? data.item! : row)));
      flash(`${item.name} updated`);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not save");
    } finally {
      setBusy(null);
    }
  };

  const savePrice = async (item: MenuItem) => {
    const raw = drafts[item.id];
    if (raw === undefined) return;
    const price = Number(raw);
    if (!Number.isFinite(price) || price < 0) {
      flash("Enter a valid price");
      return;
    }
    await patchItem(item, { price });
    setDrafts((current) => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });
  };

  const copyTag = async (table: DiningTable) => {
    const url = `${window.location.origin}/r/${slug}/t/${table.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(table.id);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      flash(url);
    }
  };

  const signOut = async () => {
    await fetch("/api/staff", { method: "DELETE" });
    router.refresh();
  };

  const stats = useMemo(() => {
    const paid = orders.filter((order) => order.paymentStatus === "paid");
    const revenue = paid.reduce((sum, order) => sum + order.total, 0);
    const itemCount = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const order of orders) {
      for (const item of order.items) {
        const entry = itemCount.get(item.name) ?? { name: item.name, qty: 0, revenue: 0 };
        entry.qty += item.qty;
        entry.revenue += item.qty * item.price;
        itemCount.set(item.name, entry);
      }
    }
    const top = [...itemCount.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

    const hours = new Map<number, number>();
    for (const order of orders) {
      const hour = new Date(order.createdAt).getHours();
      hours.set(hour, (hours.get(hour) ?? 0) + order.total);
    }
    const buckets = [...hours.entries()].sort((a, b) => a[0] - b[0]);
    const peak = Math.max(1, ...buckets.map(([, value]) => value));

    return {
      count: orders.length,
      revenue,
      avg: paid.length ? Math.round(revenue / paid.length) : 0,
      top,
      buckets,
      peak,
      live: orders.filter((order) =>
        ["received", "accepted", "preparing", "ready"].includes(order.status),
      ).length,
    };
  }, [orders]);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white">
              <ChartIcon className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-[15px] font-extrabold leading-tight text-ink">Owner console</h1>
              <p className="text-[11px] font-medium text-muted">{restaurantName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/kitchen/${slug}`}
              className="rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink-soft"
            >
              <ChefIcon className="mr-1 inline h-3.5 w-3.5" />
              Kitchen
            </Link>
            <Link
              href={`/r/${slug}`}
              className="rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-ink-soft"
            >
              Guest view
            </Link>
            <button
              type="button"
              onClick={signOut}
              className="rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-muted"
            >
              Lock
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-5xl gap-1 px-4 sm:px-6">
          {(
            [
              ["menu", "Menu & prices"],
              ["tables", "Tables & tags"],
              ["reports", "Reports"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`relative px-3 py-2.5 text-[12.5px] font-bold transition ${
                tab === key ? "text-brand" : "text-muted hover:text-ink-soft"
              }`}
            >
              {label}
              {tab === key ? (
                <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-brand" />
              ) : null}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto w-full max-w-5xl px-4 py-5 sm:px-6">
        {tab === "menu" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-muted">
                Edit prices and hide dishes the moment they sell out. Changes hit the guest menu
                instantly.
              </p>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-muted ring-1 ring-line">
                {items.filter((item) => item.available).length}/{items.length} available
              </span>
            </div>

            {categories.map((category) => {
              const rows = items.filter((item) => item.categoryId === category.id);
              if (!rows.length) return null;
              return (
                <section key={category.id} className="card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                    <h2 className="text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-ink-soft">
                      {category.name}
                    </h2>
                    <span className="text-[10.5px] font-semibold text-muted">{rows.length}</span>
                  </div>

                  <ul className="divide-y divide-line">
                    {rows.map((item) => (
                      <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.name}
                          className={`h-11 w-11 shrink-0 rounded-lg object-cover ${
                            item.available ? "" : "grayscale"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="clamp-1 text-[13px] font-bold text-ink">{item.name}</p>
                          <p className="text-[10.5px] font-medium text-muted">
                            {item.veg === "veg" ? "Veg" : "Non-veg"} · {inr(item.price)}
                          </p>
                        </div>

                        <div className="flex w-[92px] items-center rounded-lg bg-canvas px-2 py-1 ring-1 ring-line">
                          <span className="text-[11px] font-bold text-muted">₹</span>
                          <input
                            value={drafts[item.id] ?? String(item.price)}
                            onChange={(event) =>
                              setDrafts((current) => ({
                                ...current,
                                [item.id]: event.target.value.replace(/[^\d]/g, "").slice(0, 6),
                              }))
                            }
                            inputMode="numeric"
                            aria-label={`Price for ${item.name}`}
                            className="w-full bg-transparent px-1 text-right text-[12.5px] font-bold tabular-nums text-ink outline-none"
                          />
                          {drafts[item.id] !== undefined ? (
                            <button
                              type="button"
                              onClick={() => savePrice(item)}
                              disabled={busy === item.id}
                              aria-label={`Save price for ${item.name}`}
                              className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand text-white disabled:opacity-50"
                            >
                              <CheckIcon className="h-3 w-3" />
                            </button>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => patchItem(item, { available: !item.available })}
                          disabled={busy === item.id}
                          aria-label={`Toggle availability for ${item.name}`}
                          className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                            item.available ? "bg-good" : "bg-line"
                          } disabled:opacity-50`}
                        >
                          <span
                            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                              item.available ? "left-[22px]" : "left-0.5"
                            }`}
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : null}

        {tab === "tables" ? (
          <div className="space-y-4">
            <p className="text-[12px] text-muted">
              Print one NFC tag per table. Each tag writes the guest straight into this table's
              cart, so the kitchen knows where to deliver.
            </p>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tables.map((table) => (
                <div key={table.id} className="card p-4">
                  <div className="flex items-center justify-between">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-soft text-brand">
                      <NfcIcon className="h-4 w-4" />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-muted">
                      {table.seats} seats
                    </span>
                  </div>
                  <p className="mt-3 text-[17px] font-extrabold tracking-tight text-ink">
                    {table.code}
                  </p>
                  <p className="text-[11.5px] text-muted">{table.zone}</p>

                  <p className="mt-3 truncate rounded-lg bg-canvas px-2 py-1.5 text-[10px] font-medium text-muted">
                    /r/{slug}/t/{table.code}
                  </p>

                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyTag(table)}
                      className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-ink text-[11px] font-bold text-white"
                    >
                      {copied === table.id ? (
                        <>
                          <CheckIcon className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon className="h-3 w-3" /> Copy tag URL
                        </>
                      )}
                    </button>
                    <Link
                      href={`/r/${slug}/t/${table.code}`}
                      className="grid h-8 place-items-center rounded-lg border border-line px-2.5 text-[11px] font-bold text-ink-soft"
                    >
                      Test
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-line bg-white px-4 py-3">
              <p className="text-[11px] leading-relaxed text-muted">
                <span className="font-bold text-ink-soft">Printing tip:</span> write the URL to an
                NTAG213 sticker with any NFC writer app, then stick it to the table's menu card.
                Guests tap once — the browser opens straight to their table.
              </p>
            </div>
          </div>
        ) : null}

        {tab === "reports" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Orders" value={String(stats.count)} note="all time in demo" />
              <Kpi label="Collected" value={inr(stats.revenue)} note="paid orders only" />
              <Kpi label="Avg ticket" value={inr(stats.avg)} note="per paid order" />
              <Kpi label="Open now" value={String(stats.live)} note="in the kitchen" />
            </div>

            <div className="card p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                Sales by hour
              </p>
              {stats.buckets.length === 0 ? (
                <p className="mt-3 text-[12px] text-muted">
                  No orders yet. Place one from the guest menu to see this fill in.
                </p>
              ) : (
                <div className="mt-4 flex h-32 items-end gap-2">
                  {stats.buckets.map(([hour, value]) => (
                    <div key={hour} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[9px] font-bold tabular-nums text-muted">
                        {inr(value)}
                      </span>
                      <div
                        className="w-full rounded-t-md bg-brand/85"
                        style={{ height: `${Math.max(6, (value / stats.peak) * 88)}px` }}
                      />
                      <span className="text-[9.5px] font-semibold text-muted">{hour}:00</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="card p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                  Top dishes
                </p>
                {stats.top.length === 0 ? (
                  <p className="mt-3 text-[12px] text-muted">Nothing sold yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {stats.top.map((item, index) => (
                      <li key={item.name} className="flex items-center gap-2.5">
                        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-canvas text-[10px] font-extrabold text-muted">
                          {index + 1}
                        </span>
                        <span className="clamp-1 flex-1 text-[12.5px] font-semibold text-ink">
                          {item.name}
                        </span>
                        <span className="text-[11px] font-bold tabular-nums text-muted">
                          {item.qty} sold
                        </span>
                        <span className="w-14 text-right text-[11.5px] font-bold tabular-nums text-ink">
                          {inr(item.revenue)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="card p-4">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                  Recent orders
                </p>
                {orders.length === 0 ? (
                  <p className="mt-3 text-[12px] text-muted">No orders yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-line">
                    {orders.slice(0, 8).map((order) => (
                      <li key={order.id} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="text-[12px] font-bold text-ink">
                            {order.code} · {order.tableCode}
                          </p>
                          <p className="text-[10.5px] text-muted">
                            {STATUS_META[order.status].short} ·{" "}
                            {order.items.reduce((sum, item) => sum + item.qty, 0)} items
                          </p>
                        </div>
                        <span className="text-[12px] font-bold tabular-nums text-ink">
                          {inr(order.total)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {toast ? (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-[11.5px] font-bold text-white shadow-lg">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card p-4">
      <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1.5 text-[21px] font-extrabold leading-none tabular-nums tracking-tight text-ink">
        {value}
      </p>
      <p className="mt-1 text-[10.5px] font-medium text-muted">{note}</p>
    </div>
  );
}
