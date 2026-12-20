"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { z } from "zod";
import { getPathname, redirect } from "@/i18n/navigation";
import type { ActionResult } from "@/lib/action-result";
import { safeNextPath } from "@/lib/auth/safe-next";
import { createServerSupabase } from "@/lib/supabase/server";

const carIdSchema = z.uuid();

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/**
 * Adds the car to the signed-in user's favourites, or removes it when it is
 * already there. Signed-out visitors go to /login?next=<page they were on>;
 * `next` comes from a hidden field, so it is validated with safeNextPath.
 * An unknown or unpublished car cannot be added: { ok: false, error: "not_found" }.
 */
export async function toggleFavorite(
  _prev: ActionResult<"unauthenticated" | "not_found">,
  formData: FormData,
): Promise<ActionResult<"unauthenticated" | "not_found">> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (typeof userId !== "string") {
    const locale = await getLocale();
    const next = safeNextPath(
      field(formData, "next"),
      getPathname({ href: "/cars", locale }),
    );
    return redirect({
      href: { pathname: "/login", query: { next } },
      locale,
    });
  }

  const carId = carIdSchema.safeParse(field(formData, "carId"));
  if (!carId.success) return { ok: false, error: "not_found" };

  const { data: existing, error: lookupError } = await supabase
    .from("favorites")
    .select("car_id")
    .eq("user_id", userId)
    .eq("car_id", carId.data)
    .maybeSingle();
  if (lookupError) throw lookupError;

  if (existing) {
    // Removing never needs the car to be visible (it may have been hidden since).
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("car_id", carId.data);
    if (error) throw error;
  } else {
    // Staff can read drafts under RLS; only published cars may be favourited.
    const { data: car, error: carError } = await supabase
      .from("cars")
      .select("id")
      .eq("id", carId.data)
      .eq("is_published", true)
      .maybeSingle();
    if (carError) throw carError;
    if (!car) return { ok: false, error: "not_found" };

    const { error } = await supabase
      .from("favorites")
      .insert({ user_id: userId, car_id: carId.data });
    // 23505: a concurrent request already added it; the end state is the same.
    if (error && error.code !== "23505") throw error;
  }

  refresh();
  return { ok: true };
}
