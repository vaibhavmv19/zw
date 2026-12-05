import { notFound } from "next/navigation";
import { AdminConsole } from "@/components/admin/AdminConsole";
import { StaffGate } from "@/components/StaffGate";
import { getRestaurant, listTables, menuFor, recentOrders } from "@/lib/orders";
import { getStaffRole } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = getRestaurant(slug);
  if (!restaurant) notFound();

  const role = await getStaffRole(slug);
  if (role !== "owner") {
    return (
      <StaffGate
        slug={slug}
        role="owner"
        title="Owner console"
        subtitle="Manage the menu, print table tags and read today's numbers. One PIN, no passwords to remember."
      />
    );
  }

  const { categories, items } = menuFor(restaurant.id);
  const tables = listTables(restaurant.id);
  const orders = recentOrders(restaurant.id, 60);

  return (
    <AdminConsole
      slug={slug}
      restaurantName={restaurant.name}
      categories={categories}
      initialItems={items}
      tables={tables}
      initialOrders={orders}
    />
  );
}
