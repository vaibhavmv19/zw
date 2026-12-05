import { notFound } from "next/navigation";
import { OrderTracker } from "@/components/order/OrderTracker";
import { getRestaurant, orderDetail } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function OrderPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const order = orderDetail(id);
  if (!order || order.restaurantId !== restaurant.id) notFound();

  return (
    <OrderTracker
      slug={slug}
      restaurantName={restaurant.name}
      phone={restaurant.phone}
      initialOrder={order}
    />
  );
}
