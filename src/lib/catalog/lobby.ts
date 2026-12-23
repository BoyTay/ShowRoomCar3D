import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { publicAssetUrl } from "@/lib/assets";
import { LOBBY_TAG } from "@/lib/catalog/cache";
import { toI18nText } from "@/lib/i18n-text";
import { byWalk, isSpotId, slotOf } from "@/lib/lobby/spots";
import type { LobbyCar } from "@/lib/lobby/types";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];

/** A car with what the lobby needs, as the select in getLobbyCars returns it. */
export type LobbyRow = Pick<
  Tables["cars"]["Row"],
  | "id"
  | "slug"
  | "year"
  | "price"
  | "status"
  | "fuel_type"
  | "thumbnail_url"
  | "glb_url"
> & {
  car_models: {
    name: string;
    brands: { name: string } | null;
    config_options: Pick<
      Tables["config_options"]["Row"],
      | "id"
      | "type"
      | "name"
      | "price_delta"
      | "value_hex"
      | "material_key"
      | "is_default"
      | "sort_order"
    >[];
  } | null;
  car_specs: Pick<
    Tables["car_specs"]["Row"],
    "horsepower" | "accel_0_100" | "top_speed_kmh"
  > | null;
  showroom_slots: Pick<Tables["showroom_slots"]["Row"], "spot"> | null;
};

// One literal, so supabase-js can check the shape against the schema.
const SELECT =
  "id, slug, year, price, status, fuel_type, thumbnail_url, glb_url, car_models(name, brands(name), config_options(id, type, name, price_delta, value_hex, material_key, is_default, sort_order)), car_specs(horsepower, accel_0_100, top_speed_kmh), showroom_slots!inner(spot)" as const;

/** Maps one row to a lobby car; null when the car has no place in the hall. */
export function toLobbyCar(row: LobbyRow): LobbyCar | null {
  const spot = row.showroom_slots?.spot;
  if (!isSpotId(spot)) return null;
  return {
    id: row.id,
    slug: row.slug,
    brandName: row.car_models?.brands?.name ?? "",
    modelName: row.car_models?.name ?? "",
    year: row.year,
    priceVnd: Number(row.price),
    status: row.status,
    thumbnailUrl: row.thumbnail_url
      ? publicAssetUrl("car-media", row.thumbnail_url)
      : null,
    glbUrl: row.glb_url ? publicAssetUrl("car-models", row.glb_url) : null,
    specs: {
      horsepower: row.car_specs?.horsepower ?? null,
      accel0100: row.car_specs?.accel_0_100 ?? null,
      topSpeedKmh: row.car_specs?.top_speed_kmh ?? null,
    },
    electric: row.fuel_type === "electric",
    paints: (row.car_models?.config_options ?? [])
      .filter((o) => o.type === "paint")
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({
        id: o.id,
        name: toI18nText(o.name),
        priceDelta: Number(o.price_delta),
        hex: o.value_hex,
        materialKey: o.material_key,
        isDefault: o.is_default,
      })),
    spot,
    slot: slotOf(spot),
  };
}

/**
 * Published cars that have a place in the hall, floor by floor and left to
 * right. Cached under the `lobby` tag, which every car, slot, brand and
 * model edit expires (see lib/catalog/cache.ts). Uses the anonymous client with
 * an explicit `is_published` filter on top of RLS, like getPublicCarDetail. A
 * database error throws, so a failed read is never cached as an empty lobby.
 */
export async function getLobbyCars(): Promise<LobbyCar[]> {
  "use cache";
  cacheTag(LOBBY_TAG);
  cacheLife("minutes");
  const { data, error } = await createPublicSupabase()
    .from("cars")
    .select(SELECT)
    .eq("is_published", true);
  if (error) throw new Error(`getLobbyCars: ${error.message}`);
  return (data ?? [])
    .map(toLobbyCar)
    .filter((car): car is LobbyCar => car !== null)
    .sort((a, b) => byWalk(a.slot, b.slot));
}

/**
 * getLobbyCars for rendering: a failed read is logged and returned as null, so
 * a database that cannot be reached neither breaks the build nor takes the home
 * page down. Null is not an empty lobby: the caller may ask again later.
 */
export async function tryLobbyCars(): Promise<LobbyCar[] | null> {
  try {
    return await getLobbyCars();
  } catch (error) {
    // Not Next's own prerender/dynamic signals: those must reach the framework.
    unstable_rethrow(error);
    console.error("getLobbyCars failed", error);
    return null;
  }
}
