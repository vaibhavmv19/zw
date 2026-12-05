import { notFound } from "next/navigation";
import { CartProvider } from "@/components/cart/CartProvider";
import { getRestaurant, menuFor } from "@/lib/orders";

export const dynamic = "force-dynamic";

export default async function RestaurantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const { items } = menuFor(restaurant.id);
  const menuItems = items.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    image: item.image,
    veg: item.veg,
  }));

  return (
    <div className="min-h-dvh bg-canvas">
      <div className="mx-auto min-h-dvh w-full max-w-[520px] bg-white pb-24 shadow-[0_0_80px_rgba(15,17,21,0.07)]">
        <CartProvider slug={slug} menuItems={menuItems}>
          {children}
        </CartProvider>
      </div>
    </div>
  );
}
