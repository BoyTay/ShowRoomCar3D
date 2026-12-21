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

export type ToggleFavoriteResult = ActionResult<
  "unauthenticated" | "not_found" | "failed"
>;

/** A database error: logged here, shown to the user as a generic failure. */
function failed(error: unknown): ToggleFavoriteResult {
  console.error("toggleFavorite failed", error);
  return { ok: false, error: "failed" };
}

/**
 * Sets the car's favourite state to what the button asked for (`intent` =
 * "add" | "remove", taken from the state the page rendered), so a stale page or
 * a double submit ends in the state the button promised instead of flipping.
 * Signed-out visitors go to /login?next=<page they were on>; `next` comes from a
 * hidden field, so it is validated with safeNextPath. An unknown or unpublished
 * car cannot be added: { ok: false, error: "not_found" }. Database errors
 * return { ok: false, error: "failed" }. The page is refreshed afterwards
 * unless the form sends refresh=0.
 */
export async function toggleFavorite(
  _prev: ToggleFavoriteResult,
  formData: FormData,
): Promise<ToggleFavoriteResult> {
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
  const intent = field(formData, "intent");
  if (!carId.success || (intent !== "add" && intent !== "remove")) {
    return { ok: false, error: "not_found" };
  }

  if (intent === "remove") {
    // Removing never needs the car to be visible (it may have been hidden since).
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", userId)
      .eq("car_id", carId.data);
    if (error) return failed(error);
  } else {
    // Staff can read drafts under RLS; only published cars may be favourited.
    const { data: car, error: carError } = await supabase
      .from("cars")
      .select("id")
      .eq("id", carId.data)
      .eq("is_published", true)
      .maybeSingle();
    if (carError) return failed(carError);
    if (!car) return { ok: false, error: "not_found" };

    const { error } = await supabase
      .from("favorites")
      .insert({ user_id: userId, car_id: carId.data });
    // 23505: already a favourite (stale page or double submit): same end state.
    if (error && error.code !== "23505") return failed(error);
  }

  // The 3D lobby opts out (refresh=0): its URL is the car's page, pushed with
  // the History API, so a refresh would render that page over the hall. It
  // updates its own state from the result instead.
  if (field(formData, "refresh") !== "0") refresh();
  return { ok: true };
}
