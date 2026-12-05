"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/ui";

export function StaffGate({
  slug,
  role,
  title,
  subtitle,
}: {
  slug: string;
  role: "owner" | "kitchen";
  title: string;
  subtitle: string;
}) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pin.length < 4 || busy) return;
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, pin, role }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "That PIN does not match");
      }
      router.refresh();
    } catch (cause) {
      setBusy(false);
      setPin("");
      setError(cause instanceof Error ? cause.message : "Sign-in failed");
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-[#0e1014] px-5 py-10 text-white">
      <div className="w-full max-w-[380px]">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" />
          <span className="text-[13px] font-extrabold tracking-tight">ZAWDX</span>
        </Link>

        <h1 className="mt-8 text-[26px] font-extrabold leading-tight tracking-[-0.02em]">
          {title}
        </h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/45">{subtitle}</p>

        <form onSubmit={submit} className="mt-7">
          <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">
            Staff PIN
          </label>
          <input
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, "").slice(0, 4));
              setError(null);
            }}
            inputMode="numeric"
            autoFocus
            placeholder="••••"
            className="mt-2 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3.5 text-center text-[22px] font-extrabold tracking-[0.5em] text-white outline-none placeholder:tracking-[0.4em] placeholder:text-white/20 focus:border-brand/60"
          />

          {error ? (
            <p className="mt-2 text-[12px] font-semibold text-bad">{error}</p>
          ) : (
            <p className="mt-2 text-[11px] text-white/30">
              Demo PIN <span className="font-bold text-white/55">2468</span>
            </p>
          )}

          <button
            type="submit"
            disabled={busy || pin.length < 4}
            className="mt-4 h-12 w-full rounded-xl bg-brand text-[13px] font-extrabold uppercase tracking-wide text-white transition active:scale-[0.99] disabled:opacity-40"
          >
            {busy ? "Checking…" : "Unlock console"}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-between text-[11px] text-white/30">
          <Link href="/" className="hover:text-white/60">
            ← Demo home
          </Link>
          <Link href={`/r/${slug}`} className="hover:text-white/60">
            Guest menu ↗
          </Link>
        </div>
      </div>
    </div>
  );
}
