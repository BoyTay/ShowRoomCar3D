import { byWalk, floorOf, type Floor } from "./spots";
import type { LoadState, LobbyCar, Quality, Vec3 } from "./types";

/** Once this many bytes were fetched without the visitor asking, stop auto-loading. */
export const AUTO_BYTES_CAP = 12_000_000;
/** Cars within this distance (metres) of the camera are worth loading. */
export const NEAR_RADIUS = 12;
/** How many GLBs may be in flight at once. */
export const CONCURRENCY: Record<Quality, number> = { high: 2, low: 1 };
/** How many GLBs may be loading or in memory at once. */
export const LIVE_BUDGET: Record<Quality, number> = { high: 5, low: 3 };

export type LoadPlanInput = {
  cars: Pick<LobbyCar, "slug" | "glbUrl" | "slot">[];
  focusedSlug: string | null;
  selectedSlug: string | null;
  cameraPos: Vec3;
  /** The floor the visitor is on. */
  floor: Floor;
  load: Record<string, LoadState>;
  quality: Quality;
  autoBytes: number;
  neighboursAllowed: boolean;
};

export type LoadPlan = {
  start: { slug: string; auto: boolean }[];
  release: string[];
};

type PlanCar = LoadPlanInput["cars"][number];

function distance(a: Vec3, car: PlanCar): number {
  const { x, y, z } = car.slot;
  return Math.hypot(a[0] - x, a[1] - y, a[2] - z);
}

/**
 * Decides which GLBs to start loading and which loaded ones to release.
 *
 * Start priority: selected > focused > neighbours of the focused car (in
 * walking order, only when neighboursAllowed) > cars within NEAR_RADIUS (nearest
 * first). At high quality, once neighboursAllowed, every car counts as near, so
 * the overview shows the whole hall and not only its middle. Cars that are loading, ready or errored are never started, and
 * neither are cars without a glbUrl. The selected car is the only explicit
 * user intent (auto: false); every other start is auto and is dropped once
 * autoBytes reaches AUTO_BYTES_CAP. Only the selected and focused cars may
 * exceed LIVE_BUDGET; neighbours and near cars start only into free budget
 * slots, or, on the visitor's floor, take the place of a ready car on the other
 * floor. The combined list is cut to the free concurrency slots.
 *
 * Release: when ready + loading + start exceeds LIVE_BUDGET, ready
 * cars on the other floor go first, then the farthest. The focused and selected cars are never released, and
 * loading cars are never released here (the loader aborts those itself).
 */
export function planLoads(i: LoadPlanInput): LoadPlan {
  const statusOf = (slug: string) => i.load[slug]?.status ?? "idle";
  const bySlug = new Map(i.cars.map((c) => [c.slug, c]));

  const ordered: { slug: string; auto: boolean }[] = [];
  const seen = new Set<string>();
  const add = (slug: string | null, auto: boolean) => {
    if (slug === null || seen.has(slug)) return;
    const car = bySlug.get(slug);
    if (!car || !car.glbUrl) return;
    if (statusOf(slug) !== "idle") return;
    seen.add(slug);
    ordered.push({ slug, auto });
  };

  add(i.selectedSlug, false);
  add(i.focusedSlug, true);

  if (i.neighboursAllowed && i.focusedSlug !== null) {
    const walk = [...i.cars].sort((a, b) => byWalk(a.slot, b.slot));
    const at = walk.findIndex((c) => c.slug === i.focusedSlug);
    if (at !== -1) {
      add(walk[at - 1]?.slug ?? null, true);
      add(walk[at + 1]?.slug ?? null, true);
    }
  }

  const wholeHall = i.quality === "high" && i.neighboursAllowed;
  const near = i.cars
    .map((car) => ({ slug: car.slug, d: distance(i.cameraPos, car) }))
    .filter((c) => wholeHall || c.d <= NEAR_RADIUS)
    .sort((a, b) => a.d - b.d);
  for (const c of near) add(c.slug, true);

  const overCap = i.autoBytes >= AUTO_BYTES_CAP;
  const loading = i.cars.filter((c) => statusOf(c.slug) === "loading").length;
  const ready = i.cars.filter((c) => statusOf(c.slug) === "ready");
  const free = Math.max(0, CONCURRENCY[i.quality] - loading);

  // Only the selected and focused cars may push the live count over budget
  // (release then makes room). Neighbours and near cars fill free budget
  // slots only; otherwise they would evict a ready car that then becomes
  // idle and near again, and the planner would load and release in a loop.
  let roomForOthers = Math.max(
    0,
    LIVE_BUDGET[i.quality] - ready.length - loading,
  );
  const kept = (slug: string) =>
    slug === i.focusedSlug || slug === i.selectedSlug;
  const here = (car: PlanCar | undefined) =>
    car !== undefined && floorOf(car.slot) === i.floor;
  // A car that made way is on the other floor and may not evict in turn.
  let toSpare = ready.filter((c) => !kept(c.slug) && !here(c)).length;
  const start = ordered
    .filter((s) => !(s.auto && overCap))
    .filter((s) => {
      if (kept(s.slug)) return true;
      if (roomForOthers === 0) {
        if (toSpare === 0 || !here(bySlug.get(s.slug))) return false;
        toSpare -= 1;
        return true;
      }
      roomForOthers -= 1;
      return true;
    })
    .slice(0, free);

  const live = ready.length + loading + start.length;
  const excess = live - LIVE_BUDGET[i.quality];
  const release =
    excess > 0
      ? ready
          .filter((c) => !kept(c.slug))
          .map((c) => ({
            slug: c.slug,
            here: here(c),
            d: distance(i.cameraPos, c),
          }))
          .sort((a, b) => Number(a.here) - Number(b.here) || b.d - a.d)
          .slice(0, excess)
          .map((c) => c.slug)
      : [];

  return { start, release };
}
