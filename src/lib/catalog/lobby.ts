import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { publicAssetUrl } from "@/lib/assets";
import { LOBBY_TAG } from "@/lib/catalog/cache";
import type { LobbyCar } from "@/lib/lobby/types";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];

/** A car with what the lobby needs, as the select in getLobbyCars returns it. */
export type LobbyRow = Pick<
  Tables["cars"]["Row"],
  "id" | "slug" | "year" | "price" | "status" | "thumbnail_url" | "glb_url"
> & {
  car_models: {
    name: string;
    brands: { name: string } | null;
  } | null;
  car_specs: Pick<
    Tables["car_specs"]["Row"],
    "horsepower" | "accel_0_100" | "top_speed_kmh"
  > | null;
  showroom_slots: Pick<
    Tables["showroom_slots"]["Row"],
    "pos_x" | "pos_y" | "pos_z" | "rot_y" | "scale"
  > | null;
};

// One literal, so supabase-js can check the shape against the schema.
const SELECT =
  "id, slug, year, price, status, thumbnail_url, glb_url, car_models(name, brands(name)), car_specs(horsepower, accel_0_100, top_speed_kmh), showroom_slots!inner(pos_x, pos_y, pos_z, rot_y, scale)" as const;

/** Maps one row to a lobby car; null when the car has no slot to stand in. */
export function toLobbyCar(row: LobbyRow): LobbyCar | null {
  const slot = row.showroom_slots;
  if (!slot) return null;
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
    slot: {
      x: Number(slot.pos_x),
      y: Number(slot.pos_y),
      z: Number(slot.pos_z),
      rotY: Number(slot.rot_y),
      scale: Number(slot.scale),
    },
  };
}

/**
 * Published cars that have a slot in the 3D lobby, left to right (slot.x
 * ascending). Cached under the `lobby` tag, which every car, slot, brand and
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
    .sort((a, b) => a.slot.x - b.slot.x);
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
