import type { LoadState, LobbyCar, Quality } from "./types";

/** The building itself counts as much as this many cars. */
const BUILDING = 2;
/** Cars seen through the front that are worth waiting for. */
const CARS: Record<Quality, number> = { high: 3, low: 1 };

/**
 * How much of the scene outside has arrived, 0 to 1: the building (its code and
 * first picture), then the models of the hall's middle car and its neighbours,
 * by bytes. A car that failed or has no model is not waited for.
 */
export function sceneProgress(
  drawn: boolean,
  cars: Pick<LobbyCar, "slug" | "glbUrl" | "slot">[],
  load: Record<string, LoadState>,
  quality: Quality,
): number {
  const middle = cars[Math.floor(cars.length / 2)];
  const order = [...cars].sort((a, b) => a.slot.x - b.slot.x);
  const at = middle ? order.indexOf(middle) : 0;
  const waited = [order[at], order[at - 1], order[at + 1]]
    .filter((car) => car !== undefined)
    .slice(0, CARS[quality])
    .filter((car) => car.glbUrl);
  let have = drawn ? BUILDING : 0;
  for (const { slug } of waited) {
    const s = load[slug];
    if (s?.status === "ready" || s?.status === "error") have += 1;
    else if (s?.total) have += Math.min(1, s.loaded / s.total) * 0.98;
  }
  return have / (BUILDING + waited.length);
}
