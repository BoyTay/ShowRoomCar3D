import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { CARS_TAG } from "@/lib/catalog/cache";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

export type ConfigOptionRow =
  Database["public"]["Tables"]["config_options"]["Row"];

/**
 * Paint, wheel and interior options of a model, in display order. Cached under
 * the `cars` tag, which every model and option edit expires.
 */
async function getModelOptions(modelId: string): Promise<ConfigOptionRow[]> {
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
