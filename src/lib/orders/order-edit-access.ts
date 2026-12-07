import { getCurrentUser, type AuthContext } from "@/lib/permissions";

/** Staff who may change orders (same rule as the order status / notes endpoint) */
export async function orderEditor(): Promise<AuthContext | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const ok =
    user.role === "super_admin" ||
    user.role === "admin" ||
    user.role === "store_manager" ||
    user.permissions.includes("*") ||
    user.permissions.includes("orders.edit") ||
    user.permissions.includes("orders.manage");
  return ok ? user : null;
}
