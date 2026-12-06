import Link from "next/link";
import { notFound } from "next/navigation";
import { ActiveOrderPill, CartBar } from "@/components/cart/CartBar";
import { MenuBrowser } from "@/components/menu/MenuBrowser";
import { ShareButton } from "@/components/menu/ShareButton";
import { ChevronLeftIcon, Chip, ClockIcon, NfcIcon, RatingBadge, RoundButton } from "@/components/ui";
import { inr, isOpenNow } from "@/lib/format";
import { findTable, getRestaurant, menuFor } from "@/lib/orders";
import { getTableCode } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MenuPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const search = await searchParams;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const queryTable = typeof search.table === "string" ? search.table : undefined;
  const tableCode = await getTableCode(queryTable);
  const table = tableCode ? findTable(restaurant.id, tableCode) : undefined;
  const { categories, items } = menuFor(restaurant.id);
  const open = isOpenNow(restaurant.opensAt, restaurant.closesAt);

  return (
    <div>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={restaurant.heroImage}
          alt={`${restaurant.name} interior`}
          className="h-[178px] w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-black/45" />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          {table ? (
            <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-white backdrop-blur">
              <NfcIcon className="h-3 w-3" /> Table {table.code}
            </span>
          ) : (
            <RoundButton href="/" label="Back to demo home">
              <ChevronLeftIcon className="h-4 w-4" />
            </RoundButton>
          )}
          <ShareButton />
        </div>

        <div className="absolute inset-x-0 bottom-5 flex flex-wrap items-center gap-2 px-4">
          <Chip tone="dark">
            <NfcIcon className="h-3.5 w-3.5" />
            {table ? table.zone : "NFC menu"}
          </Chip>
          <Chip tone="dark">No app needed</Chip>
        </div>
      </div>

      <div className="relative -mt-5 rounded-t-[24px] bg-white px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink">
              {restaurant.name}
            </h1>
            <p className="mt-1 text-[12.5px] font-medium text-muted">
              {restaurant.cuisine.join(" · ")} · {restaurant.area}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <RatingBadge value={restaurant.rating} />
            <p className="mt-1 text-[10px] font-semibold text-muted">
              {(restaurant.ratingCount / 1000).toFixed(1)}k ratings
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <Chip tone={open ? "good" : "line"}>
            <span className={`h-1.5 w-1.5 rounded-full ${open ? "bg-good" : "bg-muted"}`} />
            {open ? "Open now" : "Closed"} · {restaurant.opensAt}–{restaurant.closesAt}
          </Chip>
          <Chip tone="line">
            <ClockIcon className="h-3 w-3" />
            Dine-in
          </Chip>
          <Chip tone="line">{inr(restaurant.costForTwo)} for two</Chip>
        </div>

        <div className="mt-3 rounded-xl bg-canvas px-3 py-2.5">
          <p className="text-[11.5px] leading-relaxed text-muted">
            <span className="font-bold text-ink-soft">
              {table ? `You are seated at ${table.code} · ${table.zone}.` : "Scan the tag on your table"}
            </span>{" "}
            {table
              ? "Order here and the kitchen gets it instantly."
              : "to load this table's menu and order without waiting for a server."}
          </p>
          {table ? (
            <Link
              replace
              href={`/r/${slug}/bill`}
              className="mt-1.5 inline-block text-[11px] font-extrabold text-brand"
            >
              View the table&apos;s bill →
            </Link>
          ) : null}
        </div>
      </div>

      <ActiveOrderPill slug={slug} />
      <MenuBrowser categories={categories} items={items} />
      <CartBar slug={slug} />
    </div>
  );
}
