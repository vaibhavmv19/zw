import { cookies } from "next/headers";

export const STAFF_COOKIE = "zawdx_staff";
export const TABLE_COOKIE = "zawdx_table";

export async function getStaffRole(slug: string): Promise<"owner" | "kitchen" | null> {
  const store = await cookies();
  const raw = store.get(STAFF_COOKIE)?.value;
  if (!raw) return null;
  const [cookieSlug, role] = raw.split("|");
  if (cookieSlug !== slug) return null;
  return role === "owner" || role === "kitchen" ? role : null;
}

export async function getTableCode(fallback?: string): Promise<string | null> {
  const store = await cookies();
  return store.get(TABLE_COOKIE)?.value ?? fallback ?? null;
}
