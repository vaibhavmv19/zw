import { notFound } from "next/navigation";
import { BillClient } from "@/components/bill/BillClient";
import { findTable, getRestaurant } from "@/lib/orders";
import { getTableCode } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function BillPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const code = await getTableCode();
  const table = code ? findTable(restaurant.id, code) : undefined;

  return (
    <BillClient
      slug={slug}
      restaurantName={restaurant.name}
      tableCode={table?.code ?? null}
      restaurantPhone={restaurant.phone}
    />
  );
}
