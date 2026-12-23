import "server-only";
import { publicAssetUrl } from "@/lib/assets";
import { isSpotId } from "@/lib/lobby/spots";
import { createServerSupabase } from "@/lib/supabase/server";
import type { StockCar } from "./stock";

/** Supabase returns at most this many rows for one request. */
const CHUNK = 1000;

/**
 * Every car, the newest first. The admin pages count, filter and sort them here
 * instead of in the database: a showroom has tens of cars, and one list keeps
 * the figures of all pages the same. Session client: staff see hidden cars and
 * every customer's favourites (RLS), others do not.
 */
export async function readStock(): Promise<StockCar[]> {
  const supabase = await createServerSupabase();
  const cars: StockCar[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await supabase
      .from("cars")
      .select(
        "id, slug, year, price, status, condition, is_published, thumbnail_url, glb_url, car_models(name, brands(name)), showroom_slots(spot), favorites(count)",
      )
      .order("created_at", { ascending: false })
      .order("slug")
      .range(from, from + CHUNK - 1);
    if (error) throw new Error(`stock query failed: ${error.message}`);
    for (const c of data) {
      const spot = c.showroom_slots?.spot;
      cars.push({
        id: c.id,
        name: c.car_models
          ? `${c.car_models.brands?.name ?? ""} ${c.car_models.name}`.trim()
          : c.slug,
        year: c.year,
        price: c.price,
        status: c.status,
        condition: c.condition,
        published: c.is_published,
        cover: c.thumbnail_url
          ? publicAssetUrl("car-media", c.thumbnail_url)
          : null,
        hasModel: !!c.glb_url,
        spot: isSpotId(spot) ? spot : null,
        likes: c.favorites[0]?.count ?? 0,
      });
    }
    if (data.length < CHUNK) return cars;
  }
}
