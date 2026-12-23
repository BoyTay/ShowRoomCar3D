import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { publicAssetUrl } from "@/lib/assets";
import { LOBBY_TAG } from "@/lib/catalog/cache";
import { parseCarFilters } from "@/lib/catalog/filters";
import { listCars } from "@/lib/catalog/queries";
import { createPublicSupabase } from "@/lib/supabase/public";

// Any edit of a car, model or brand expires the lobby tag, so it fits here too.
async function getFirstCover(): Promise<string | null> {
  "use cache";
  cacheTag(LOBBY_TAG);
  cacheLife("minutes");
  const { items } = await listCars(createPublicSupabase(), parseCarFilters({}));
  const path = items[0]?.thumbnail_url;
  return path ? publicAssetUrl("car-media", path) : null;
}

/**
 * Photo of the first card on /cars as people open it: no filters, first page.
 * Null when there is none or the read failed (a build without a database).
 */
export async function tryFirstCover(): Promise<string | null> {
  try {
    return await getFirstCover();
  } catch (error) {
    // Not Next's own prerender/dynamic signals: those must reach the framework.
    unstable_rethrow(error);
    console.error("getFirstCover failed", error);
    return null;
  }
}
