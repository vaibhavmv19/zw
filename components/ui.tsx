import Link from "next/link";
import type { Veg } from "@/lib/types";

export function VegMark({ veg, className = "" }: { veg: Veg; className?: string }) {
  const color = veg === "veg" ? "#17914b" : "#d6374a";
  return (
    <span
      title={veg === "veg" ? "Vegetarian" : "Non-vegetarian"}
      className={`inline-flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-[3px] border-[1.5px] ${className}`}
      style={{ borderColor: color }}
    >
      <span className="h-[7px] w-[7px] rounded-full" style={{ background: color }} />
    </span>
  );
}

export function RatingBadge({ value, className = "" }: { value: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md bg-good px-1.5 py-0.5 text-[11px] font-bold text-white ${className}`}
    >
      <StarIcon className="h-2.5 w-2.5" />
      {value.toFixed(1)}
    </span>
  );
}

export function Chip({
  children,
  tone = "line",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "line" | "brand" | "good" | "dark";
  className?: string;
}) {
  const tones = {
    line: "border-line bg-white text-ink-soft",
    brand: "border-brand/25 bg-brand-soft text-brand-700",
    good: "border-good/25 bg-good/10 text-good",
    dark: "border-white/15 bg-white/10 text-white",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Stepper({
  qty,
  onDec,
  onInc,
  disabled = false,
  className = "",
}: {
  qty: number;
  onDec: () => void;
  onInc: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex h-9 items-center justify-between rounded-xl border border-brand/40 bg-white px-0.5 shadow-sm ${className}`}
    >
      <button
        type="button"
        onClick={onDec}
        disabled={disabled}
        aria-label="Remove one"
        className="grid h-8 w-8 place-items-center rounded-lg text-brand transition active:scale-90 disabled:opacity-40"
      >
        <MinusIcon className="h-3.5 w-3.5" />
      </button>
      <span className="min-w-4 text-center text-[13px] font-extrabold tabular-nums text-ink">
        {qty}
      </span>
      <button
        type="button"
        onClick={onInc}
        disabled={disabled}
        aria-label="Add one"
        className="grid h-8 w-8 place-items-center rounded-lg text-brand transition active:scale-90 disabled:opacity-40"
      >
        <PlusIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function RoundButton({
  href,
  children,
  label,
}: {
  href: string;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink shadow-md backdrop-blur transition active:scale-95"
    >
      {children}
    </Link>
  );
}

export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`grid place-items-center rounded-xl bg-brand text-white shadow-[0_6px_16px_-6px_rgba(252,128,25,0.9)] ${className}`}
    >
      <span className="text-[15px] font-extrabold leading-none tracking-tight">Z</span>
    </span>
  );
}

/* ---------- icons ---------- */

type IconProps = { className?: string };

export function StarIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45-4.7-4.6 6.5-.95z" />
    </svg>
  );
}

export function PlusIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className={className} aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function MinusIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className={className} aria-hidden>
      <path d="M5 12h14" />
    </svg>
  );
}

export function ChevronLeftIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function SearchIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className={className} aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function NfcIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" className={className} aria-hidden>
      <path d="M6.5 3.5h11a2 2 0 012 2v13a2 2 0 01-2 2h-11a2 2 0 01-2-2v-13a2 2 0 012-2z" />
      <path d="M9 8.5a5 5 0 000 7M12 6a8.5 8.5 0 000 12M15 8.5a5 5 0 010 7" />
    </svg>
  );
}

export function CheckIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 13l4.5 4.5L19 7" />
    </svg>
  );
}

export function ClockIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  );
}

export function ShareIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5" />
    </svg>
  );
}

export function CopyIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="9" y="9" width="11" height="11" rx="2.5" />
      <path d="M15 6.5A2.5 2.5 0 0012.5 4H7a3 3 0 00-3 3v5.5A2.5 2.5 0 006.5 15" />
    </svg>
  );
}

export function ArrowRightIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

export function UtensilsIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M6 3v7a2.5 2.5 0 005 0V3M8.5 12.5V21M16.5 3c-1.6 1.4-2.3 3.2-2.3 5.4 0 1.6.7 2.6 2.3 2.6s2.3-1 2.3-2.6C18.8 6.2 18.1 4.4 16.5 3zM16.5 11v10" />
    </svg>
  );
}

export function ChefIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M7 12a4 4 0 01-.6-7.95A4 4 0 0113 3a4 4 0 013.6 1.05A4 4 0 0117 12" />
      <path d="M7 12h10v6a2 2 0 01-2 2H9a2 2 0 01-2-2v-6zM9 16.5h6" />
    </svg>
  );
}

export function ChartIcon({ className = "" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" className={className} aria-hidden>
      <path d="M4 20V9M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}
