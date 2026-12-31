import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { CARS_TAG } from "@/lib/catalog/cache";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { RoomOption } from "@/lib/configurator/options";
import { pickLocale, toI18nText } from "@/lib/i18n-text";
import type { Database } from "@/types/database";

export type ConfigOptionRow =
  Database["public"]["Tables"]["config_options"]["Row"];

/**
 * Paint, wheel and interior options of a model, in display order. Cached under
 * the `cars` tag, which every model and option edit expires.
 */
export async function getModelOptions(
  modelId: string,
): Promise<ConfigOptionRow[]> {
  "use cache";
  cacheTag(CARS_TAG);
  cacheLife("minutes");
  const { data, error } = await createPublicSupabase()
    .from("config_options")
    .select("*")
    .eq("model_id", modelId)
    .order("type")
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(`getModelOptions: ${error.message}`);
  return data ?? [];
}

/** The rows as the 3D room uses them, in the visitor's language. */
export const toRoomOptions = (
  rows: readonly ConfigOptionRow[],
  locale: Parameters<typeof pickLocale>[1],
): RoomOption[] =>
  rows.map((o) => ({
    id: o.id,
    type: o.type,
    materialKey: o.material_key,
    name: pickLocale(toI18nText(o.name), locale),
    priceDelta: Number(o.price_delta),
    hex: o.value_hex,
    isDefault: o.is_default,
  }));

/** For rendering: a failed read is logged, and the room opens without options. */
export async function tryModelOptions(
  modelId: string,
): Promise<ConfigOptionRow[]> {
  try {
    return await getModelOptions(modelId);
  } catch (error) {
    // Not Next's own prerender/dynamic signals: those must reach the framework.
    unstable_rethrow(error);
    console.error("getModelOptions failed", error);
    return [];
  }
}
