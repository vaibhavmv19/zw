"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OrderTracker } from "@/components/order/OrderTracker";
import { NfcIcon } from "@/components/ui";
import { readOrderSnapshot, saveOrderSnapshot } from "@/lib/clientSession";
import type { OrderDetail } from "@/lib/types";

type State =
  | { kind: "loading" }
  | { kind: "ready"; order: OrderDetail; live: boolean }
  | { kind: "missing" };

const RETRY_MS = 1500;
const MAX_ATTEMPTS = 6;

export function OrderPageClient({
  slug,
  orderId,
  restaurantName,
  phone,
}: {
  slug: string;
  orderId: string;
  restaurantName: string;
  phone: string;
}) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    // A copy saved on this phone renders immediately and survives a host that forgot the
    // order between instances (serverless with no shared store configured).
    const snapshot = readOrderSnapshot(slug, orderId);
    if (snapshot) setState({ kind: "ready", order: snapshot, live: false });

    let attempts = 0;
    const load = async () => {
      attempts += 1;
      try {
        const response = await fetch(`/api/orders/${orderId}`, { cache: "no-store" });
        if (response.ok) {
          const data = (await response.json()) as { order: OrderDetail };
          if (cancelled) return;
          saveOrderSnapshot(slug, data.order);
          setState({ kind: "ready", order: data.order, live: true });
          return;
        }
        if (response.status !== 404) throw new Error("request failed");
      } catch {
        if (cancelled) return;
      }

      if (cancelled) return;
      // The saved copy already renders; the tracker keeps retrying quietly behind it.
      if (snapshot) return;
      if (attempts >= MAX_ATTEMPTS) {
        setState({ kind: "missing" });
        return;
      }
      timer = setTimeout(load, RETRY_MS);
    };

    load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, orderId]);

  if (state.kind === "ready") {
    return (
      <OrderTracker
        slug={slug}
        restaurantName={restaurantName}
        phone={phone}
        initialOrder={state.order}
        initialLive={state.live}
      />
    );
  }

  if (state.kind === "loading") {
    return (
      <div className="min-h-dvh bg-canvas">
        <div className="bg-[#0e1014] px-5 pb-7 pt-6">
          <span className="flex w-fit items-center gap-1.5 rounded-full border border-white/15 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-white/55">
            <NfcIcon className="h-3 w-3" />
            {restaurantName}
          </span>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand">
            Order
          </p>
          <h1 className="mt-1 text-[25px] font-extrabold leading-tight tracking-[-0.025em] text-white">
            Loading your order…
          </h1>
          <p className="mt-1.5 text-[12px] text-white/45">Checking with the kitchen.</p>
        </div>
        <div className="px-4 pt-4">
          <div className="card animate-pulse space-y-3 p-4">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex items-center gap-3">
                <span className="h-6 w-6 rounded-full bg-line/70" />
                <span className="h-3 flex-1 rounded bg-line/70" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="bg-[#0e1014] px-5 pb-7 pt-6">
        <Link
          href={`/r/${slug}`}
          replace
          className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/45"
        >
          ← {restaurantName}
        </Link>
        <h1 className="mt-5 text-[25px] font-extrabold leading-tight tracking-[-0.025em] text-white">
          We can&apos;t find that order
        </h1>
        <p className="mt-1.5 max-w-[42ch] text-[12px] leading-relaxed text-white/45">
          An order link only works on the phone that placed it once the kitchen server has
          cleared its memory. Your table&apos;s combined bill still has every order on it.
        </p>
      </div>

      <div className="px-4 pt-4">
        <div className="card p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
            Order reference
          </p>
          <p className="mt-1 break-all font-mono text-[12.5px] font-semibold text-ink-soft">
            {orderId}
          </p>
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            If you were charged, show this reference to the staff at your table.
          </p>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <Link
            href={`/r/${slug}/bill`}
            replace
            className="flex h-11 items-center justify-center rounded-xl bg-brand text-[12.5px] font-extrabold text-white"
          >
            Open my table&apos;s bill
          </Link>
          <div className="flex gap-2">
            <Link
              href={`/r/${slug}`}
              replace
              className="flex h-11 flex-1 items-center justify-center rounded-xl border border-line bg-white text-[12.5px] font-bold text-ink-soft"
            >
              Back to the menu
            </Link>
            <a
              href={`tel:${phone.replace(/\s/g, "")}`}
              className="flex h-11 items-center justify-center rounded-xl border border-line bg-white px-4 text-[12px] font-bold text-ink-soft"
            >
              Call staff
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
