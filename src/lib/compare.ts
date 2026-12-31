/** Cars side by side at most: more do not fit on a screen. */
export const MAX_COMPARE = 3;

const SLUG = /^[a-z0-9-]{1,120}$/;

/** The cars named in the address (`?car=a&car=b`), in order; the rest is dropped. */
export function parseCompare(car: string | string[] | undefined): string[] {
  const slugs = [car ?? []].flat().filter((slug) => SLUG.test(slug));
  return [...new Set(slugs)].slice(0, MAX_COMPARE);
}

export function compareHref(slugs: readonly string[]): string {
  const query = new URLSearchParams(slugs.map((slug) => ["car", slug]));
  return slugs.length > 0 ? `/compare?${query}` : "/compare";
}

/**
 * Which of the figures are the best, by index. None when fewer than two are
 * known or all known ones are equal: there is nothing to win.
 */
export function bestOf(
  values: (number | null | undefined)[],
  better: "high" | "low",
): number[] {
  const known = values.filter((v) => v != null);
  if (new Set(known).size < 2) return [];
  const best = better === "high" ? Math.max(...known) : Math.min(...known);
  return values.flatMap((v, i) => (v === best ? [i] : []));
}
