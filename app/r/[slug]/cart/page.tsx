import { notFound } from "next/navigation";
import { CartReview } from "@/components/cart/CartReview";
import { getRestaurant } from "@/lib/orders";
import { getTableCode } from "@/lib/session";
import { findTable } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function CartPage({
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
  const code = await getTableCode(queryTable);
  const table = code ? findTable(restaurant.id, code) : undefined;

  return <CartReview slug={slug} tableCode={table?.code ?? null} zone={table?.zone ?? null} />;
}
