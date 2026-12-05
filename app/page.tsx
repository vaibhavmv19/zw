import Link from "next/link";
import {
  ArrowRightIcon,
  BrandMark,
  ChartIcon,
  ChefIcon,
  ClockIcon,
  NfcIcon,
} from "@/components/ui";

const tables = [
  { code: "T01", zone: "Window Side", seats: 2 },
  { code: "T02", zone: "Garden Deck", seats: 4 },
  { code: "T03", zone: "Garden Deck", seats: 4 },
  { code: "T04", zone: "Mezzanine", seats: 2 },
  { code: "T05", zone: "Bar Counter", seats: 2 },
  { code: "T06", zone: "Family Booth", seats: 6 },
];

const steps = [
  {
    title: "Tap the tag",
    body: "Every table carries a printed NFC tag with its own URL. No app, no sign-up, no QR app hunting.",
  },
  {
    title: "Order in seconds",
    body: "The full menu opens with photos, veg filters and notes. The cart stays on the guest's phone.",
  },
  {
    title: "Kitchen sees it live",
    body: "New tickets land on the kitchen board instantly. Guests watch Received → Ready from their seat.",
  },
];

const surfaces = [
  {
    href: "/r/spice-route",
    title: "Customer menu",
    body: "Search, filters, cart, UPI or cash checkout.",
    icon: <NfcIcon className="h-5 w-5" />,
  },
  {
    href: "/kitchen/spice-route",
    title: "Kitchen board",
    body: "Accept, prepare and mark ready in one tap.",
    icon: <ChefIcon className="h-5 w-5" />,
  },
  {
    href: "/admin/spice-route",
    title: "Owner console",
    body: "Prices, sold-out toggles, table tags and reports.",
    icon: <ChartIcon className="h-5 w-5" />,
  },
  {
    href: "/r/spice-route/t/T04",
    title: "Table tag flow",
    body: "What the guest sees the moment they tap T04.",
    icon: <ClockIcon className="h-5 w-5" />,
  },
];

export default function Home() {
  return (
    <main className="min-h-dvh overflow-hidden bg-[#0b0c10] text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(70%_60%_at_50%_0%,rgba(252,128,25,0.22),transparent_70%)]" />

      <div className="relative mx-auto w-full max-w-6xl px-5 pb-20">
        <header className="flex items-center justify-between py-6">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <div>
              <p className="text-[15px] font-extrabold leading-none tracking-tight">ZAWDX</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">
                NFC ordering
              </p>
            </div>
          </div>
          <Link
            href="/r/spice-route"
            className="rounded-full border border-white/15 px-4 py-2 text-[12px] font-semibold text-white/75 transition hover:bg-white/5"
          >
            Open demo menu
          </Link>
        </header>

        <section className="pt-10 pb-14">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
            <span className="h-1.5 w-1.5 rounded-full bg-brand animate-live" />
            Live demo · Spice Route Kitchen
          </span>

          <h1 className="mt-6 max-w-3xl text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[62px]">
            The menu is already
            <br />
            <span className="bg-gradient-to-r from-brand via-[#ffab5e] to-[#ffd29b] bg-clip-text text-transparent">
              on the table.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-white/55">
            ZAWDX turns every table into an ordering surface. Guests tap a tag, browse a
            Swiggy-grade menu and check out from their phone — the kitchen gets the ticket
            before a server has to walk over.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/r/spice-route/t/T04"
              className="flex items-center gap-2 rounded-full bg-brand px-6 py-3.5 text-[13.5px] font-extrabold text-white shadow-[0_16px_40px_-16px_rgba(252,128,25,0.95)] transition active:scale-[0.99]"
            >
              <NfcIcon className="h-4 w-4" />
              Tap Table T04
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/kitchen/spice-route"
              className="flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-[13.5px] font-bold text-white/80 transition hover:bg-white/5"
            >
              <ChefIcon className="h-4 w-4" />
              Enter the kitchen
            </Link>
          </div>

          <p className="mt-4 text-[11.5px] text-white/35">
            Demo staff PIN <span className="font-bold text-white/60">2468</span> · UPI is
            simulated and clearly labelled.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand/15 text-[12px] font-extrabold text-brand">
                0{index + 1}
              </span>
              <h3 className="mt-4 text-[15px] font-bold">{step.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/45">{step.body}</p>
            </div>
          ))}
        </section>

        <section className="mt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">
                Six tags, one restaurant
              </h2>
              <p className="mt-1 text-[12.5px] text-white/45">
                Each tag opens the same menu with its own table already attached.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tables.map((table) => (
              <Link
                key={table.code}
                href={`/r/spice-route/t/${table.code}`}
                className="group rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-4 transition hover:border-brand/40"
              >
                <div className="flex items-center justify-between">
                  <NfcIcon className="h-4 w-4 text-brand" />
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-white/30">
                    {table.seats} seats
                  </span>
                </div>
                <p className="mt-5 text-[17px] font-extrabold tracking-tight">{table.code}</p>
                <p className="text-[11px] text-white/40">{table.zone}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">Four working surfaces</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {surfaces.map((surface) => (
              <Link
                key={surface.href}
                href={surface.href}
                className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-brand/40 hover:bg-white/[0.05]"
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-brand">
                  {surface.icon}
                </span>
                <p className="mt-4 text-[14px] font-bold">{surface.title}</p>
                <p className="mt-1 flex-1 text-[12px] leading-relaxed text-white/45">
                  {surface.body}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-bold text-brand">
                  Open
                  <ArrowRightIcon className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-white/30">
          <p>ZAWDX · prototype build · Spice Route Kitchen, Indiranagar</p>
          <p>
            Menu imagery is illustrative. Online payments are <span className="text-white/55">simulated</span>.
          </p>
        </footer>
      </div>
    </main>
  );
}
