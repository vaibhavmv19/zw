"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, NfcIcon } from "@/components/ui";
import { storeSessionToken } from "@/lib/clientSession";

export function TableSplash({
  slug,
  code,
  zone,
  restaurantName,
}: {
  slug: string;
  code: string;
  zone: string;
  restaurantName: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<"reading" | "ready" | "error">("reading");
  const [progress, setProgress] = useState(8);

  useEffect(() => {
    let alive = true;
    const tick = setInterval(() => {
      setProgress((value) => (value >= 96 ? value : value + 6));
    }, 70);

    const run = async () => {
      try {
        const response = await fetch("/api/table-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, code }),
        });
        if (!response.ok) throw new Error("tag rejected");
        const data = (await response.json()) as { session?: { token?: string } };
        if (!data.session?.token) throw new Error("no session token");
        storeSessionToken(slug, data.session.token);
        if (!alive) return;
        setPhase("ready");
        setProgress(100);
        setTimeout(() => {
          if (alive) router.replace(`/r/${slug}?table=${code}`);
        }, 1150);
      } catch {
        if (alive) setPhase("error");
      }
    };

    run();
    return () => {
      alive = false;
      clearInterval(tick);
    };
  }, [slug, code, router]);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-between overflow-hidden bg-[#0c0d11] px-6 py-10 text-white">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[280px] w-[280px] -translate-x-1/2 rounded-full bg-brand/25 blur-[90px]" />

      <div className="relative flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-white/45">
        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
        NFC tag detected
      </div>

      <div className="relative flex flex-col items-center text-center">
        <div className="relative grid h-[132px] w-[132px] place-items-center">
          {phase === "reading" ? (
            <>
              <span className="nfc-ring absolute inset-0 rounded-full border border-brand/60" />
              <span
                className="nfc-ring absolute inset-0 rounded-full border border-brand/40"
                style={{ animationDelay: "0.7s" }}
              />
              <span
                className="nfc-ring absolute inset-0 rounded-full border border-brand/25"
                style={{ animationDelay: "1.4s" }}
              />
            </>
          ) : null}
          <span
            className={`relative grid h-20 w-20 place-items-center rounded-[26px] transition ${
              phase === "error"
                ? "bg-bad/20 text-bad"
                : phase === "ready"
                  ? "bg-good/20 text-good"
                  : "bg-brand text-white shadow-[0_0_50px_-6px_rgba(252,128,25,0.8)]"
            }`}
          >
            {phase === "ready" ? (
              <CheckIcon className="h-9 w-9 animate-pop" />
            ) : (
              <NfcIcon className="h-9 w-9" />
            )}
          </span>
        </div>

        <p className="mt-8 text-[13px] font-medium text-white/50">{restaurantName}</p>
        <h1 className="mt-1 text-[34px] font-extrabold leading-none tracking-[-0.03em]">
          {phase === "error" ? "Tag unreadable" : `Table ${code}`}
        </h1>
        <p className="mt-2 text-[13.5px] font-medium text-white/55">
          {phase === "error"
            ? "We could not open this table. Ask staff for help."
            : phase === "ready"
              ? `${zone} · opening your menu`
              : "Identifying your table…"}
        </p>

        <div className="mt-7 h-1 w-[180px] overflow-hidden rounded-full bg-white/12">
          <div
            className={`h-full rounded-full transition-[width] duration-150 ${
              phase === "error" ? "bg-bad" : phase === "ready" ? "bg-good" : "bg-brand"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="relative w-full max-w-[320px] text-center">
        <p className="text-[11px] leading-relaxed text-white/35">
          No app, no sign-up. This tag is unique to your table, so the kitchen always knows
          where to bring the food.
        </p>
        <button
          type="button"
          onClick={() => router.replace(`/r/${slug}?table=${code}`)}
          className="mt-4 w-full rounded-xl border border-white/15 py-2.5 text-[12.5px] font-semibold text-white/70 transition active:scale-[0.99]"
        >
          Skip to menu
        </button>
      </div>
    </div>
  );
}
