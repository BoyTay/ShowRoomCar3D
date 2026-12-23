import { describe, expect, test } from "vitest";
import {
  assignSpots,
  LAMP_ROWS,
  SPOTS,
  VEIL_SECONDS,
  WALK_SECONDS,
  walkAt,
} from "@/lib/lobby/walk";

describe("walkAt", () => {
  test("starts outside with the doors shut and the hall dimmed", () => {
    const w = walkAt(0);
    expect(w).toMatchObject({ along: 0, run: 0, dusk: 1, door: 0 });
    expect(w.inside).toBeCloseTo(0.55);
    expect(w.rows).toHaveLength(LAMP_ROWS);
  });

  test("ends inside with everything lit", () => {
    const w = walkAt(WALK_SECONDS);
    expect(w.along).toBeCloseTo(1);
    expect(w.door).toBe(1);
    expect(w.inside).toBeCloseTo(1);
    for (const row of w.rows) expect(row).toBeCloseTo(1);
    expect(VEIL_SECONDS).toBeLessThan(WALK_SECONDS);
  });

  test("the camera never goes back, and waits for the doors", () => {
    let last = 0;
    for (let t = 0; t <= WALK_SECONDS; t += 0.05) {
      const { along, door } = walkAt(t);
      expect(along).toBeGreaterThanOrEqual(last);
      // Past the middle of its path the camera is at the doors.
      if (along > 0.51) expect(door).toBeGreaterThan(0.5);
      last = along;
    }
  });
});

describe("assignSpots", () => {
  const cars = ["a", "b", "c", "d", "e"].map((slug, i) => ({
    slug,
    slot: { x: i },
  }));

  test("the middle car stands on the turntable, its neighbours beside it", () => {
    const spots = assignSpots(cars, "c");
    expect([...spots.keys()]).toEqual(["c", "b", "d", "a", "e"]);
    expect([...spots.values()]).toEqual([0, 1, 2, 3, 4]);
  });

  test("an unknown middle still places every car once", () => {
    expect(assignSpots(cars, null).size).toBe(5);
    expect(assignSpots([], null).size).toBe(0);
  });

  test("more cars than spots: the rest stay out", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      slug: `car-${i}`,
      slot: { x: i },
    }));
    const spots = assignSpots(many, "car-10");
    expect(spots.size).toBe(SPOTS.length);
    expect(new Set(spots.values()).size).toBe(SPOTS.length);
  });
});
