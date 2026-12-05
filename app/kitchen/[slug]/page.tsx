import { notFound } from "next/navigation";
import { KitchenBoard } from "@/components/kitchen/KitchenBoard";
import { StaffGate } from "@/components/StaffGate";
import { getRestaurant } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function KitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const role = await getStaffRole(slug);
  if (!role) {
    return (
      <StaffGate
        slug={slug}
        role="kitchen"
        title="Kitchen display"
        subtitle="Unlock the live ticket board for the pass. Orders refresh automatically once you are in."
      />
    );
  }

  return <KitchenBoard slug={slug} restaurantName={restaurant.name} />;
}
