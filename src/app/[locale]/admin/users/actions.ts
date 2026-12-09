"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { type SetUserRoleError, setUserRole } from "@/lib/admin/set-user-role";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { UserRole } from "@/lib/auth/roles";
import { createAdminSupabase } from "@/lib/supabase/admin";

export type RoleFormState = ActionResult<SetUserRoleError> | null;

/** The actor always comes from the verified session, never from the form. */
export async function setUserRoleAction(
  _prev: RoleFormState,
  formData: FormData,
): Promise<RoleFormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "forbidden" };

  const result = await setUserRole(
    { db: createAdminSupabase(), actor: { id: user.id, role: user.role } },
    {
      userId: String(formData.get("userId") ?? ""),
      role: String(formData.get("role") ?? "") as UserRole,
    },
  );
  if (result.ok) refresh();
  return result;
}
