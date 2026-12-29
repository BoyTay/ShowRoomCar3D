"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import {
  AVATAR_EXTENSIONS,
  type AvatarExtension,
  avatarPath,
} from "@/lib/avatar";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { newPasswordSchema } from "@/lib/validation/auth";
import { profileSchema } from "@/lib/validation/profile";

/** Verified user id from the JWT, or null when the session is gone. */
async function currentUserId() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  return { supabase, userId: typeof sub === "string" ? sub : null };
}

/** Input arrives from the browser as plain strings; Zod narrows it. */
export async function updateProfile(input: {
  fullName: string;
  phone: string;
  locale: string;
}): Promise<ActionResult<"invalid" | "unauthenticated" | "too_fast">> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "unauthenticated" };
  if (!(await allow("profile", userId)))
    return { ok: false, error: "too_fast" };

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      locale: parsed.data.locale,
    })
    .eq("id", userId);
  if (error) return { ok: false, error: "invalid" };
  refresh();
  return { ok: true };
}

/**
 * Records the avatar the browser just uploaded to avatars/{uid}/avatar.<ext>.
 * The URL is built here, never taken from the client; `?v=` busts the CDN cache.
 */
export async function updateAvatar(
  ext: AvatarExtension,
): Promise<ActionResult<"invalid" | "unauthenticated" | "too_fast">> {
  if (!AVATAR_EXTENSIONS.includes(ext)) return { ok: false, error: "invalid" };

  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "unauthenticated" };
  if (!(await allow("profile", userId)))
    return { ok: false, error: "too_fast" };

  const { data } = supabase.storage
    .from("avatars")
    .getPublicUrl(avatarPath(userId, ext));
  // The column is not writable by API roles; userId comes from the verified JWT.
  const { error } = await createAdminSupabase()
    .from("profiles")
    .update({ avatar_url: `${data.publicUrl}?v=${Date.now()}` })
    .eq("id", userId);
  if (error) return { ok: false, error: "invalid" };
  refresh();
  return { ok: true };
}

export async function changePassword(input: {
  password: string;
  confirm: string;
}): Promise<
  ActionResult<"invalid" | "unauthenticated" | "weak_password" | "too_fast">
> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const { supabase, userId } = await currentUserId();
  if (!userId) return { ok: false, error: "unauthenticated" };
  if (!(await allow("password", userId)))
    return { ok: false, error: "too_fast" };

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return {
      ok: false,
      error: error.code === "weak_password" ? "weak_password" : "invalid",
    };
  }
  return { ok: true };
}
