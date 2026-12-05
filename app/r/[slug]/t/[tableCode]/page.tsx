import Link from "next/link";
import { notFound } from "next/navigation";
import { TableSplash } from "@/components/menu/TableSplash";
import { findTable, getRestaurant } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function TableTagPage({
  params,
}: {
  params: Promise<{ slug: string; tableCode: string }>;
}) {
  const { slug, tableCode } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const table = findTable(restaurant.id, tableCode);
  if (!table) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#0d0e12] px-8 text-center">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">
            Tag not recognised
          </p>
          <h1 className="mt-3 text-[22px] font-extrabold text-white">
            This table tag is not active
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/55">
            Ask the staff for a fresh tag, or browse the menu and order at the counter.
          </p>
          <Link
            href={`/r/${slug}`}
            className="mt-6 inline-block rounded-full bg-brand px-5 py-2.5 text-[13px] font-bold text-white"
          >
            Open the menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <TableSplash
      slug={slug}
      code={table.code}
      zone={table.zone}
      restaurantName={restaurant.name}
    />
  );
}
