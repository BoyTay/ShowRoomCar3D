import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { writeAudit } from "@/lib/audit";
import { hasRole, type UserRole } from "@/lib/auth/roles";
import { Constants, type Database } from "@/types/database";

export type SetUserRoleError =
  "forbidden" | "self_change" | "last_admin" | "not_found" | "invalid";

const inputSchema = z.object({
  userId: z.uuid(),
  role: z.enum(Constants.public.Enums.user_role),
});

/**
 * Changes a user's role and records it. `db` must be the admin client (the role
 * column is not writable by API roles); `actor` must come from the verified session.
 */
export async function setUserRole(
  deps: {
    db: SupabaseClient<Database>;
    actor: { id: string; role: UserRole };
  },
  input: { userId: string; role: UserRole },
): Promise<ActionResult<SetUserRoleError>> {
  const { db, actor } = deps;
  if (!hasRole(actor.role, "admin")) return { ok: false, error: "forbidden" };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { userId, role } = parsed.data;
  if (userId === actor.id) return { ok: false, error: "self_change" };

  const { data: current } = await db
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (!current) return { ok: false, error: "not_found" };

  const { data: updated, error } = await db
    .from("profiles")
    .update({ role })
    .eq("id", userId)
    .select("id");
  if (error) {
    // Raised by the guard_role_change trigger when demoting the only admin.
    if (error.message.includes("last_admin"))
      return { ok: false, error: "last_admin" };
    throw new Error(`role update failed: ${error.message}`);
  }
  if (!updated?.length) return { ok: false, error: "not_found" };

  await writeAudit(db, {
    actorId: actor.id,
    action: "user.role_changed",
    entity: "profiles",
    entityId: userId,
    details: { from: current.role, to: role },
  });
  return { ok: true };
}
