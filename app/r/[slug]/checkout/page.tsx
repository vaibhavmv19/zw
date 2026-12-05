import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { findTable, getRestaurant } from "@/lib/orders";
import { getTableCode } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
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

  return (
    <CheckoutForm
      slug={slug}
      restaurantName={restaurant.name}
      tableCode={table?.code ?? null}
      zone={table?.zone ?? null}
    />
  );
}
