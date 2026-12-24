import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { CAR_MISS_TAG, CARS_TAG, carIdTag, carTag } from "@/lib/catalog/cache";
import { getCarDetail, type CarDetail } from "@/lib/catalog/queries";
import { createPublicSupabase } from "@/lib/supabase/public";

/**
 * A published car for everyone, cached and tagged, so its content can join the
 * prerendered page. It uses the anonymous client with an explicit
 * `is_published` filter on top of RLS: a draft can never enter this cache, even
 * when a staff member is the first to visit. Returns null for unknown and
 * hidden slugs; the caller then falls back to the session-aware read.
 *
 * Invalidated by tag from the admin Server Actions (see lib/catalog/cache.ts);
 * the lifetime only covers changes made outside them.
 *
 * Orders change `cars.status` too (trigger sync_car_status). The server expires
 * the car then (expireCarStatus); only an order that ran out in the database,
 * with nobody watching it, shows up to a minute late.
 */
export async function getPublicCarDetail(
  slug: string,
): Promise<CarDetail | null> {
  "use cache";
  const detail = await getCarDetail(createPublicSupabase(), slug, {
    publishedOnly: true,
  });
  if (!detail) {
    // A car may be published any moment: keep "not found" short-lived. Such a
    // lookup is a dynamic hole at prerender time, which is what the fallback needs.
    cacheTag(CAR_MISS_TAG);
    cacheLife("seconds");
    return null;
  }
  cacheTag(CARS_TAG, carTag(slug), carIdTag(detail.car.id));
  cacheLife("minutes");
  return detail;
}
