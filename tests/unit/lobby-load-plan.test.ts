import { describe, expect, it } from "vitest";
import {
  AUTO_BYTES_CAP,
  CONCURRENCY,
  LIVE_BUDGET,
  NEAR_RADIUS,
  planLoads,
  type LoadPlanInput,
} from "@/lib/lobby/load-plan";
import type { LoadState, Vec3 } from "@/lib/lobby/types";

type PlanCar = LoadPlanInput["cars"][number];

const car = (
  slug: string,
  x: number,
  glbUrl: string | null = `https://cdn.test/${slug}.glb`,
): PlanCar => ({
  slug,
  glbUrl,
  slot: { x, y: 0, z: 0 },
});

// Five cars in a row, 6 m apart: a (-12), b (-6), c (0), d (6), e (12).
const row = (): PlanCar[] => [
  car("a", -12),
  car("b", -6),
  car("c", 0),
  car("d", 6),
  car("e", 12),
];

const state = (status: LoadState["status"], auto = true): LoadState => ({
  status,
  loaded: 0,
  total: null,
  auto,
});

// From [0, 7, 14] every car is more than NEAR_RADIUS away
// (nearest is c at sqrt(7² + 14²) ≈ 15.65 m).
const FAR_CAMERA: Vec3 = [0, 7, 14];

const input = (over: Partial<LoadPlanInput> = {}): LoadPlanInput => ({
  cars: row(),
  focusedSlug: "c",
  selectedSlug: null,
  cameraPos: FAR_CAMERA,
  floor: 1,
  load: {},
  quality: "high",
  autoBytes: 0,
  neighboursAllowed: false,
  ...over,
});

const slugs = (plan: ReturnType<typeof planLoads>) =>
  plan.start.map((s) => s.slug);

describe("constants", () => {
  it("uses the values from the spec", () => {
    expect(AUTO_BYTES_CAP).toEqual({ high: 45_000_000, low: 12_000_000 });
    expect(NEAR_RADIUS).toBe(12);
    expect(CONCURRENCY).toEqual({ high: 2, low: 1 });
    // High: the whole hall, or the last cars never show.
    expect(LIVE_BUDGET).toEqual({ high: 12, low: 3 });
  });
});

describe("planLoads: start", () => {
  it("initially loads only the focused car when nothing else is near", () => {
    expect(planLoads(input()).start).toEqual([{ slug: "c", auto: true }]);
  });

  it("returns an empty plan when there are no cars", () => {
    expect(planLoads(input({ cars: [], focusedSlug: null }))).toEqual({
      start: [],
      release: [],
    });
  });

  it("adds both neighbours (by slot.x) once the focused car is ready", () => {
    const plan = planLoads(
      input({
        neighboursAllowed: true,
        load: { c: state("ready") },
      }),
    );
    expect(plan.start).toEqual([
      { slug: "b", auto: true },
      { slug: "d", auto: true },
    ]);
  });

  it("fills the hall with the far cars after the neighbours (high)", () => {
    const load = { b: state("ready"), c: state("ready"), d: state("ready") };
    const plan = planLoads(input({ neighboursAllowed: true, load }));
    expect(slugs(plan).sort()).toEqual(["a", "e"]);
    // Not before the first car is up, and not on a weak machine.
    expect(planLoads(input({ load })).start).toEqual([]);
    expect(
      planLoads(input({ neighboursAllowed: true, load, quality: "low" })).start,
    ).toEqual([]);
  });

  it("finds neighbours by slot.x even when the array is not sorted", () => {
    const plan = planLoads(
      input({
        cars: [
          car("e", 12),
          car("c", 0),
          car("a", -12),
          car("d", 6),
          car("b", -6),
        ],
        neighboursAllowed: true,
        load: { c: state("ready") },
      }),
    );
    expect(slugs(plan).sort()).toEqual(["b", "d"]);
  });

  it("ignores neighbours when neighboursAllowed is false", () => {
    const plan = planLoads(
      input({ neighboursAllowed: false, load: { c: state("ready") } }),
    );
    expect(plan.start).toEqual([]);
  });

  it("starts at most 2 at a time on high quality", () => {
    const plan = planLoads(input({ neighboursAllowed: true }));
    // focused first, then the previous neighbour; the next one is cut
    expect(plan.start).toHaveLength(2);
    expect(plan.start[0]).toEqual({ slug: "c", auto: true });
  });

  it("starts at most 1 at a time on low quality, counting loading cars", () => {
    const free = planLoads(input({ quality: "low", neighboursAllowed: true }));
    expect(free.start).toEqual([{ slug: "c", auto: true }]);

    const busy = planLoads(
      input({
        quality: "low",
        neighboursAllowed: true,
        load: { c: state("ready"), b: state("loading") },
      }),
    );
    expect(busy.start).toEqual([]);
  });

  it("subtracts loading cars from the high-quality allowance", () => {
    const plan = planLoads(
      input({
        neighboursAllowed: true,
        load: { c: state("ready"), b: state("loading") },
      }),
    );
    expect(plan.start).toEqual([{ slug: "d", auto: true }]);
  });

  it("never starts a car without a glbUrl", () => {
    const plan = planLoads(
      input({
        cars: [
          car("a", -12),
          car("b", -6),
          car("c", 0, null),
          car("d", 6),
          car("e", 12),
        ],
        selectedSlug: "c",
        neighboursAllowed: true,
        load: {},
      }),
    );
    expect(slugs(plan)).not.toContain("c");
    expect(slugs(plan)).toEqual(["b", "d"]);
  });

  it("puts a far, unloaded selected car first with auto: false, even at the cap", () => {
    const plan = planLoads(
      input({
        selectedSlug: "a",
        autoBytes: AUTO_BYTES_CAP.high,
        neighboursAllowed: true,
        load: { c: state("ready") },
      }),
    );
    expect(plan.start).toEqual([{ slug: "a", auto: false }]);
  });

  it("starts the selected car first with auto: false when under the cap", () => {
    const plan = planLoads(input({ selectedSlug: "a" }));
    expect(plan.start).toEqual([
      { slug: "a", auto: false },
      { slug: "c", auto: true },
    ]);
  });

  it("starts only the car the visitor stands at once over the byte cap", () => {
    const over: Partial<LoadPlanInput> = {
      quality: "low",
      autoBytes: AUTO_BYTES_CAP.low,
      neighboursAllowed: true,
      cameraPos: [0, 0, 0],
    };
    expect(slugs(planLoads(input({ ...over })))).toEqual(["c"]);
    expect(
      planLoads(input({ ...over, load: { c: state("ready") } })).start,
    ).toEqual([]);
  });

  it("fills a hall of twelve cars on high quality, and stops there", () => {
    const cars = Array.from({ length: 12 }, (_, n) => car(`n${n}`, n * 6));
    const load: Record<string, LoadState> = {};
    for (;;) {
      const plan = planLoads(
        input({
          cars,
          focusedSlug: "n0",
          neighboursAllowed: true,
          autoBytes: Object.keys(load).length * 2_600_000,
          load,
        }),
      );
      expect(plan.release).toEqual([]);
      if (plan.start.length === 0) break;
      for (const { slug } of plan.start) load[slug] = state("ready");
    }
    expect(Object.keys(load)).toHaveLength(12);
  });

  it("still auto-loads just under the byte cap", () => {
    const plan = planLoads(input({ autoBytes: AUTO_BYTES_CAP.high - 1 }));
    expect(plan.start).toEqual([{ slug: "c", auto: true }]);
  });

  it("lists a car once, at its highest priority", () => {
    const plan = planLoads(
      input({
        selectedSlug: "c",
        neighboursAllowed: true,
        autoBytes: 0,
      }),
    );
    expect(plan.start.filter((s) => s.slug === "c")).toEqual([
      { slug: "c", auto: false },
    ]);
    expect(plan.start[0]?.slug).toBe("c");
  });

  it("loads cars within NEAR_RADIUS of the camera, nearest first", () => {
    // Camera over the e end: e at ~4.5 m, d at ~7.5 m, c at ~12.8 m (out).
    const plan = planLoads(input({ focusedSlug: null, cameraPos: [12, 2, 4] }));
    expect(plan.start).toEqual([
      { slug: "e", auto: true },
      { slug: "d", auto: true },
    ]);
    expect(slugs(plan)).not.toContain("c");
  });

  it("measures distance in 3D, including slot.y", () => {
    const cars: PlanCar[] = [
      {
        slug: "low",
        glbUrl: "u",
        slot: { x: 0, y: 0, z: 0 },
      },
      {
        slug: "high",
        glbUrl: "u",
        slot: { x: 0, y: 11, z: 0 },
      },
    ];
    // camera at y = 6: "low" is 6 m away, "high" is 5 m away; with a 2D
    // (x/z) distance both would tie at 0, so only a 3D distance orders them.
    const plan = planLoads(
      input({ cars, focusedSlug: null, cameraPos: [0, 6, 0] }),
    );
    expect(slugs(plan)).toEqual(["high", "low"]);
  });

  it("counts a car exactly NEAR_RADIUS away as near", () => {
    const plan = planLoads(
      input({
        cars: [car("edge", NEAR_RADIUS)],
        focusedSlug: null,
        cameraPos: [0, 0, 0],
      }),
    );
    expect(slugs(plan)).toEqual(["edge"]);
  });

  it("ranks focused above neighbours above near cars", () => {
    const plan = planLoads(
      input({
        focusedSlug: "a",
        cameraPos: [12, 0, 0], // e is nearest, then d, c ...
        neighboursAllowed: true,
        quality: "high",
        load: {},
      }),
    );
    // a (focused) first; then its only neighbour b; near cars are cut by the
    // concurrency limit of 2.
    expect(plan.start).toEqual([
      { slug: "a", auto: true },
      { slug: "b", auto: true },
    ]);
  });

  it("does not start cars that are loading, ready or errored", () => {
    const plan = planLoads(
      input({
        selectedSlug: "a",
        neighboursAllowed: true,
        load: {
          a: state("loading", false),
          b: state("ready"),
          c: state("error"),
          d: state("idle"),
        },
      }),
    );
    expect(slugs(plan)).toEqual(["d"]);
  });

  it("does not auto-retry an errored car", () => {
    const plan = planLoads(input({ load: { c: state("error") } }));
    expect(plan.start).toEqual([]);
  });

  it("treats a car missing from the load record as idle", () => {
    const plan = planLoads(input({ load: { zzz: state("ready") } }));
    expect(plan.start).toEqual([{ slug: "c", auto: true }]);
  });
});

describe("planLoads: release", () => {
  const ready = (slug: string) => [slug, state("ready")] as const;

  it("releases exactly the farthest ready car that is neither focused nor selected (low)", () => {
    // low budget is 3; a, b, c, d are ready (4). c is focused, a is selected,
    // so b and d may go. Camera is on the x=-12 side: d (x=6) is farther.
    const plan = planLoads(
      input({
        quality: "low",
        focusedSlug: "c",
        selectedSlug: "a",
        cameraPos: [-12, 7, 14],
        load: Object.fromEntries([
          ready("a"),
          ready("b"),
          ready("c"),
          ready("d"),
        ]),
      }),
    );
    expect(plan.start).toEqual([]);
    expect(plan.release).toEqual(["d"]);
  });

  it("never releases the focused or selected car, however far", () => {
    const plan = planLoads(
      input({
        quality: "low",
        focusedSlug: "e",
        selectedSlug: "d",
        cameraPos: [-12, 7, 14], // far from every car; e and d are farthest
        load: Object.fromEntries([
          ready("a"),
          ready("b"),
          ready("d"),
          ready("e"),
        ]),
      }),
    );
    expect(plan.release).toEqual(["b"]);
  });

  it("releases nothing within the live budget", () => {
    const plan = planLoads(
      input({
        quality: "high",
        load: Object.fromEntries([
          ready("a"),
          ready("b"),
          ready("c"),
          ready("d"),
          ready("e"),
        ]),
      }),
    );
    expect(plan.release).toEqual([]);
  });

  it("counts loading and about-to-start cars against the budget", () => {
    // 3 ready + 1 loading = 4 > 3 (low): one ready car must go.
    const plan = planLoads(
      input({
        quality: "low",
        focusedSlug: "c",
        selectedSlug: null,
        cameraPos: [-12, 0, 0],
        load: {
          a: state("ready"),
          b: state("ready"),
          c: state("ready"),
          e: state("loading"),
        },
      }),
    );
    expect(plan.release).toEqual(["b"]);
  });

  it("never releases loading cars, only ready ones", () => {
    const plan = planLoads(
      input({
        quality: "low",
        focusedSlug: "c",
        cameraPos: [0, 0, 0],
        load: {
          a: state("loading"),
          b: state("loading"),
          c: state("ready"),
          d: state("loading"),
          e: state("loading"),
        },
      }),
    );
    expect(plan.release).toEqual([]);
  });

  it("releases several cars when far over budget, farthest first", () => {
    const plan = planLoads(
      input({
        quality: "low",
        focusedSlug: "c",
        cameraPos: [-12, 0, 0],
        load: Object.fromEntries([
          ready("a"),
          ready("b"),
          ready("c"),
          ready("d"),
          ready("e"),
        ]),
      }),
    );
    // 5 ready, budget 3 -> release 2: e then d.
    expect(plan.release).toEqual(["e", "d"]);
  });

  it("does not start a near car into a full budget, so nothing is evicted for it", () => {
    // 3 ready cars fill the low budget; f is idle and within NEAR_RADIUS.
    const cars = [...row(), car("f", 1)];
    const plan = planLoads(
      input({
        quality: "low",
        cars,
        focusedSlug: "c",
        cameraPos: [0, 0, 0],
        load: Object.fromEntries([ready("b"), ready("c"), ready("d")]),
      }),
    );
    expect(plan).toEqual({ start: [], release: [] });
  });

  it("does not start a neighbour into a full budget", () => {
    const cars = [...row(), car("f", 3)];
    const plan = planLoads(
      input({
        quality: "low",
        cars,
        focusedSlug: "c",
        neighboursAllowed: true,
        load: Object.fromEntries([ready("b"), ready("c"), ready("d")]),
      }),
    );
    expect(plan).toEqual({ start: [], release: [] });
  });

  it("still starts the focused car into a full budget and releases the farthest other", () => {
    const cars = [...row(), car("f", 1)];
    const plan = planLoads(
      input({
        quality: "low",
        cars,
        focusedSlug: "f",
        cameraPos: [-12, 7, 14],
        load: Object.fromEntries([ready("b"), ready("c"), ready("d")]),
      }),
    );
    expect(plan.start).toEqual([{ slug: "f", auto: true }]);
    expect(plan.release).toEqual(["d"]);
  });

  it("still starts the selected car into a full budget and releases the farthest other", () => {
    const plan = planLoads(
      input({
        quality: "low",
        selectedSlug: "x",
        cars: [...row(), car("x", 30)],
        focusedSlug: "c",
        cameraPos: [-12, 7, 14],
        load: Object.fromEntries([ready("b"), ready("c"), ready("d")]),
      }),
    );
    expect(plan.start).toEqual([{ slug: "x", auto: false }]);
    expect(plan.release).toEqual(["d"]);
  });
});
