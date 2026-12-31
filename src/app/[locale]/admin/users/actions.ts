"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { type SetUserRoleError, setUserRole } from "@/lib/admin/set-user-role";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { UserRole } from "@/lib/auth/roles";
import { hasRole } from "@/lib/auth/roles";
import { allow } from "@/lib/rate-limit";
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

const REFUSALS = ["not_requested", "staff", "order", "refund"] as const;
export type EraseResult = ActionResult<
  "forbidden" | "failed" | (typeof REFUSALS)[number]
>;

/**
 * Erases an account whose owner asked for it. The picture goes first: if that
 * fails nothing else has happened yet, and the request is still there.
 */
export async function eraseAccount(userId: string): Promise<EraseResult> {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.role, "admin"))
    return { ok: false, error: "forbidden" };
  const id = z.uuid().safeParse(userId);
  if (!id.success || !(await allow("staff", user.id)))
    return { ok: false, error: "failed" };

  const db = createAdminSupabase();
  try {
    const { data: asked } = await db
      .from("profiles")
      .select("id")
      .eq("id", id.data)
      .not("deletion_requested_at", "is", null)
      .maybeSingle()
      .throwOnError();
    if (!asked) return { ok: false, error: "not_requested" };

    const avatars = db.storage.from("avatars");
    const files = await avatars.list(id.data);
    if (files.error) throw files.error;
    if (files.data.length > 0) {
      const { error } = await avatars.remove(
        files.data.map(({ name }) => `${id.data}/${name}`),
      );
      if (error) throw error;
    }

    const { data: result } = await db
      .rpc("erase_account", { p_user: id.data, p_actor: user.id })
      .throwOnError();
    const refusal = REFUSALS.find((known) => known === result);
    if (refusal) return { ok: false, error: refusal };
    if (result !== "erased") throw new Error(`erase_account: ${result}`);
  } catch (error) {
    console.error("eraseAccount failed", error);
    return { ok: false, error: "failed" };
  }
  refresh();
  return { ok: true };
}
