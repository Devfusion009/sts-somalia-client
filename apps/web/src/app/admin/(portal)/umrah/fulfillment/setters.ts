import "server-only";
import { getServerTrpc } from "@/lib/trpc/server";

/** Active setters for assignment pickers. */
export async function activeSetters() {
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const rows = await trpc.umrah.admin.staff.setters.query().catch(() => []);
  return rows
    .filter((r) => r.status === "active")
    .map((r) => ({ profileId: r.profile_id, name: r.profile?.full_name || r.profile?.email || "Setter", openCases: r.openCases }));
}
