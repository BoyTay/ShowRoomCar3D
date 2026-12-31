"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { z } from "zod";
import type { Locale } from "@/i18n/routing";
import type { ActionResult } from "@/lib/action-result";
import { requireCustomer } from "@/lib/auth/customer";
import { getModelOptions, toRoomOptions } from "@/lib/catalog/options";
import {
  MAX_SAVED,
  optionTypes,
  priceWith,
  readSaved,
  savedOptions,
  toSaved,
} from "@/lib/configurator/saved";
import { allow } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";

const input = z.object({
  carId: z.uuid(),
  /** The room's address: what is chosen, and where to come back to. */
  path: z.string().max(1000),
  shown: optionTypes,
});

export type SaveConfigResult = ActionResult<
  "not_found" | "full" | "too_fast" | "failed"
>;

/**
 * Keeps what the 3D room shows. The price is worked out here, from the
 * showroom's own figures. The same configuration is kept once. Signed-out
 * visitors go to /login and come back to the same room.
 */
export async function saveConfig(
  request: z.input<typeof input>,
): Promise<SaveConfigResult> {
  const parsed = input.safeParse(request);
  if (!parsed.success) return { ok: false, error: "not_found" };
  const { carId, path, shown } = parsed.data;
  const user = await requireCustomer(path);
  if (!(await allow("config", user.id)))
    return { ok: false, error: "too_fast" };

  try {
    const db = await createServerSupabase();
    const [car, mine, locale] = await Promise.all([
      db
        .from("cars")
        .select("price, model_id")
        .eq("id", carId)
        .eq("is_published", true)
        .maybeSingle(),
      db
        .from("saved_configs")
        .select("car_id, options_json")
        .eq("user_id", user.id),
      getLocale().then((l) => l as Locale),
    ]);
    if (car.error) throw car.error;
    if (mine.error) throw mine.error;
    if (!car.data) return { ok: false, error: "not_found" };

    const options = toRoomOptions(
      await getModelOptions(car.data.model_id),
      locale,
    );
    const saved = toSaved(path.split("?")[1] ?? "", shown, options);
    const text = JSON.stringify(saved);
    const kept = mine.data.some(
      (row) =>
        row.car_id === carId &&
        JSON.stringify(readSaved(row.options_json)) === text,
    );
    if (kept) return { ok: true };
    if (mine.data.length >= MAX_SAVED) return { ok: false, error: "full" };

    const { error } = await db.from("saved_configs").insert({
      user_id: user.id,
      car_id: carId,
      options_json: saved,
      total_price: priceWith(
        Number(car.data.price),
        savedOptions(saved, options).chosen,
      ),
    });
    if (error) throw error;
    return { ok: true };
  } catch (error) {
    console.error("saveConfig failed", error);
    return { ok: false, error: "failed" };
  }
}

export type RemoveConfigState = { error: "too_fast" | "failed" } | null;

export async function removeConfig(
  _prev: RemoveConfigState,
  formData: FormData,
): Promise<RemoveConfigState> {
  const user = await requireCustomer("/account/configs");
  const id = z.uuid().safeParse(formData.get("configId"));
  if (!id.success) return { error: "failed" };
  if (!(await allow("config", user.id))) return { error: "too_fast" };
  const db = await createServerSupabase();
  const { error } = await db
    .from("saved_configs")
    .delete()
    .eq("id", id.data)
    .eq("user_id", user.id);
  if (error) {
    console.error("removeConfig failed", error);
    return { error: "failed" };
  }
  refresh();
  return null;
}
