import "server-only";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { getPublicCarDetail } from "@/lib/catalog/public";
import {
  getCarDetail,
  listPublishedCarSlugs,
  type CarDetail,
} from "@/lib/catalog/queries";
import { createPublicSupabase } from "@/lib/supabase/public";
import { createServerSupabase } from "@/lib/supabase/server";

/** Cars prerendered at build time; the rest render on first visit. */
const PRERENDER_LIMIT = 200;

/** Used when the catalog is empty or unreachable at build time (see below). */
const BUILD_PLACEHOLDER_SLUG = "__placeholder__";

/**
 * Prerenders the newest published cars. Cache Components needs at least one
 * param, so an empty or unreachable catalog yields a placeholder slug: it is
 * not a car, so it takes the dynamic "not found" path.
 */
export async function carStaticParams() {
  try {
    const slugs = await listPublishedCarSlugs(
      createPublicSupabase(),
      PRERENDER_LIMIT,
    );
    if (slugs.length > 0) return slugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error("carStaticParams failed", error);
  }
  return [{ slug: BUILD_PLACEHOLDER_SLUG }];
}

/** One DB round trip per request, shared by generateMetadata and the page. */
const loadCar = cache(async (slug: string) =>
  getCarDetail(await createServerSupabase(), slug),
);

/**
 * The cached public read. A failure is logged and treated as "not public", so
 * the session-aware path still gets a chance to render the page.
 */
export const loadPublicCar = cache(async (slug: string) => {
  try {
    return await getPublicCarDetail(slug);
  } catch (error) {
    // Not Next's own prerender/dynamic signals: those must reach the framework.
    unstable_rethrow(error);
    console.error("getPublicCarDetail failed", error);
    return null;
  }
});

/** The car for this slug: the cached public one, else whatever the session may see. */
export async function loadAnyCar(slug: string): Promise<CarDetail | null> {
  return (await loadPublicCar(slug)) ?? (await loadCar(slug));
}
