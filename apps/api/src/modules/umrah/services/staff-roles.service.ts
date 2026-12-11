import { Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { RlsSupabaseService } from "../../../infra/supabase/rls-supabase.service";
import { throwIfDbError } from "../../../common/errors/db-error";
import { throwIfUmrahRpcError } from "../umrah-errors";

const roleSchema = z.object({
  id: z.string(),
  profile_id: z.string(),
  status: z.enum(["active", "revoked"]),
  granted_at: z.string(),
  revoked_at: z.string().nullable(),
  profile: z.object({ full_name: z.string().nullable(), email: z.string().nullable() }).nullable(),
});

/** Platform staff roles. Only platform admin grants and revokes (enforced in SQL). */
@Injectable()
export class StaffRolesService {
  constructor(private readonly rls: RlsSupabaseService) {}

  async setters() {
    const db = this.rls.get();
    const { data, error } = await db
      .from("platform_staff_roles")
      .select("id, profile_id, status, granted_at, revoked_at, profile:profiles!platform_staff_roles_profile_id_fkey(full_name, email)")
      .eq("role_code", "umrah_setter")
      .order("status")
      .order("granted_at", { ascending: false });
    throwIfDbError(error, "Setters could not be loaded.");
    const roles = z.array(roleSchema).parse((data ?? []).map((r) => ({ ...r, profile: Array.isArray(r.profile) ? (r.profile[0] ?? null) : r.profile })));
    const active = roles.filter((r) => r.status === "active").map((r) => r.profile_id);
    const counts = new Map<string, number>();
    if (active.length) {
      const { data: rows, error: aError } = await db.from("umrah_setter_assignments").select("setter_id").is("ended_at", null).in("setter_id", active);
      throwIfDbError(aError, "Setters could not be loaded.");
      for (const r of rows ?? []) counts.set(r.setter_id as string, (counts.get(r.setter_id as string) ?? 0) + 1);
    }
    return roles.map((r) => ({ ...r, openCases: counts.get(r.profile_id) ?? 0 }));
  }

  async grantByEmail(email: string) {
    const db = this.rls.get();
    const { data: profile, error } = await db.from("profiles").select("id").ilike("email", email.trim()).maybeSingle();
    throwIfDbError(error, "The user could not be found.");
    if (!profile) throw new NotFoundException("No account uses this email.");
    const { data, error: rpcError } = await db.rpc("admin_grant_staff_role", { p_profile: profile.id, p_role: "umrah_setter" });
    throwIfUmrahRpcError(rpcError, "Access could not be granted.");
    return { roleId: z.string().parse(data) };
  }

  async revoke(roleId: string, reason?: string) {
    const { error } = await this.rls.get().rpc("admin_revoke_staff_role", { p_id: roleId, p_reason: reason ?? null });
    throwIfUmrahRpcError(error, "Access could not be revoked.");
  }

  /** The signed-in user's own staff roles. */
  async mine() {
    const { data, error } = await this.rls.get().rpc("has_staff_role", { p_role: "umrah_setter" });
    throwIfDbError(error, "Access could not be checked.");
    return { umrahSetter: data === true };
  }
}
