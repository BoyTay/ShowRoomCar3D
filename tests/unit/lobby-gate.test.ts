import { beforeEach, describe, expect, test, vi } from "vitest";
import { createPace } from "@/components/lobby/facade/pace";
import { gate } from "@/lib/lobby/gate";
import { sceneProgress } from "@/lib/lobby/progress";
import type { LoadState } from "@/lib/lobby/types";

describe("gate", () => {
  beforeEach(() => gate.setState(gate.getInitialState(), true));
  const s = () => gate.getState();

  test("a press before the building is drawn is remembered", () => {
    s().enter();
    expect(s()).toMatchObject({ phase: "outside", wanted: true });
    s().setDrawn(true);
    expect(s()).toMatchObject({ phase: "entering", wanted: false });
    // The walk ends in the same picture: nothing to cover.
    s().arrive();
    expect(s()).toMatchObject({ phase: "inside", veil: false });
  });

  test("a car's own link starts inside, covered until the hall is drawn", () => {
    s().arrive();
    expect(s()).toMatchObject({ phase: "inside", veil: true });
  });

  test("skipping covers the picture first, then goes in", () => {
    vi.useFakeTimers();
    s().skip();
    expect(s()).toMatchObject({ phase: "outside", veil: false });
    s().setDrawn(true);
    s().enter();
    s().skip();
    expect(s()).toMatchObject({ phase: "entering", veil: true });
    vi.runAllTimers();
    expect(s()).toMatchObject({ phase: "inside", veil: true });
    vi.useRealTimers();
  });

  test("once inside, the button does nothing more", () => {
    s().setDrawn(true);
    s().arrive();
    s().enter();
    expect(s().phase).toBe("inside");
  });

  test("leaving 3D uncovers the page and keeps the visitor inside", () => {
    s().enter();
    s().leave3d();
    expect(s()).toMatchObject({
      phase: "inside",
      wanted: false,
      drawn: false,
      veil: false,
    });
  });
});

describe("sceneProgress", () => {
  const spots = ["L4", "T4", "T1", "T5", "L5"] as const;
  const cars = ["a", "b", "c", "d", "e"].map((slug, i) => ({
    slug,
    glbUrl: `/${slug}.glb` as string | null,
    spot: spots[i]!,
  }));
  const state = (
    status: LoadState["status"],
    loaded = 0,
    total = 0,
  ): LoadState => ({ status, loaded, total, auto: true });

  test("goes from 0 to 1 by the building and the cars at the front", () => {
    expect(sceneProgress(false, cars, {}, "high")).toBe(0);
    expect(sceneProgress(true, cars, {}, "high")).toBeCloseTo(2 / 5);
    const half = { c: state("loading", 50, 100) };
    expect(sceneProgress(true, cars, half, "high")).toBeCloseTo(2.49 / 5);
    const all = { b: state("ready"), c: state("ready"), d: state("error") };
    expect(sceneProgress(true, cars, all, "high")).toBe(1);
  });

  test("phones wait for the first car only", () => {
    expect(sceneProgress(true, cars, { c: state("ready") }, "low")).toBe(1);
  });

  test("cars without a model are not waited for", () => {
    const bare = cars.map((c) => ({ ...c, glbUrl: null }));
    expect(sceneProgress(true, bare, {}, "high")).toBe(1);
    expect(sceneProgress(true, [], {}, "high")).toBe(1);
  });
});

describe("createPace", () => {
  const run = (ms: number, frames: number, pace = createPace()) =>
    Array.from({ length: frames }, () => pace.frame(ms / 1000)).filter(Boolean);

  test("smooth frames are never slow", () => {
    expect(run(16, 400)).toEqual([]);
  });

  test("a car arriving holds up a few frames without a verdict", () => {
    const pace = createPace();
    for (let i = 0; i < 6; i++) {
      expect(run(16, 30, pace)).toEqual([]);
      expect(run(300, 3, pace)).toEqual([]);
    }
  });

  test("two slow rounds running are slow, two very slow ones hopeless", () => {
    expect(run(40, 38)).toEqual([]);
    expect(run(40, 80)[0]).toBe("slow");
    expect(run(200, 20)[0]).toBe("hopeless");
  });

  test("a pause is not a frame", () => {
    expect(run(5000, 50)).toEqual([]);
  });

  test("drawing all the time, frames of over a second are hopeless too", () => {
    const pace = createPace();
    const verdicts = Array.from({ length: 6 }, () => pace.frame(1.5, true));
    expect(verdicts).toContain("hopeless");
  });

  test("drawing all the time, single pauses stay pauses", () => {
    const pace = createPace();
    for (let i = 0; i < 6; i++) {
      expect(pace.frame(5, true)).toBeNull();
      for (let k = 0; k < 40; k++) expect(pace.frame(0.016, true)).toBeNull();
    }
  });
});
