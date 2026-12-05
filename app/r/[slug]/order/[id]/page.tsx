import { notFound } from "next/navigation";
import { OrderPageClient } from "@/components/order/OrderPageClient";
import { getRestaurant } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  // The order is loaded in the browser from /api/orders/<id>: on serverless hosts the page
  // renderer and the API handlers run in separate processes with separate demo stores, so a
  // server-side lookup here would 404 an order that exists.
  return (
    <OrderPageClient
      slug={slug}
      orderId={id}
      restaurantName={restaurant.name}
      phone={restaurant.phone}
    />
  );
}
