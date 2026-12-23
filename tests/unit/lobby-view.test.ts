import { describe, expect, test } from "vitest";
import { SPOT_IDS, spotOf } from "@/lib/lobby/spots";
import {
  floorHides,
  floorOfView,
  floorPose,
  HOME,
  spotPose,
  wayBetween,
} from "@/lib/lobby/view";

const WIDE = { aspect: 16 / 9, sheet: false, covered: 0 };
const PHONE = { aspect: 390 / 700, sheet: false, covered: 0 };

describe("poses", () => {
  test("floor 1 is where the walk in ends", () => {
    expect(floorPose(1, 1.8)).toBe(HOME);
  });

  test("upstairs an upright screen looks at the car nearby", () => {
    expect(floorPose(2, 1.8, "L4").target[0]).toBe(0);
    expect(floorPose(2, 0.5, "L4").target[0]).toBeLessThan(-5);
  });

  test("a car is seen from its own floor and inside the building", () => {
    for (const id of SPOT_IDS)
      for (const frame of [WIDE, PHONE]) {
        const { position: p } = spotPose(id, frame);
        const { x, y, z } = spotOf(id);
        expect(p[1]).toBeGreaterThan(y + 1);
        expect(p[1]).toBeLessThan(y + 4);
        expect(Math.abs(p[0])).toBeLessThan(18);
        expect(p[2]).toBeGreaterThan(-24);
        expect(p[2]).toBeLessThan(-0.8);
        expect(floorHides(p, [x, y + 0.6, z])).toBe(false);
      }
  });

  test("phones step further back", () => {
    const away = (frame: typeof WIDE) =>
      spotPose("T1", frame).position[2] - spotOf("T1").z;
    expect(away(PHONE)).toBeGreaterThan(away(WIDE));
  });
});

describe("floors", () => {
  test("the floor follows the car", () => {
    expect(floorOfView({ floor: 2 })).toBe(2);
    expect(floorOfView({ car: "L5", open: true })).toBe(2);
    expect(floorOfView({ car: "T5", open: false })).toBe(1);
  });

  test("the way up is the way down, backwards", () => {
    expect(wayBetween(1, 1, false)).toEqual([]);
    expect(wayBetween(1, 2, true)).toHaveLength(1);
    const up = wayBetween(1, 2, false);
    expect(wayBetween(2, 1, false)).toEqual(up.toReversed());
  });

  test("the upper floor hides what is above it, but not through its opening", () => {
    const eye = HOME.position;
    expect(floorHides(eye, [-14, 5.4, -6])).toBe(true);
    expect(floorHides(eye, [0, 1, -13.5])).toBe(false);
    // Straight up through the middle.
    expect(floorHides(eye, [0, 8, -10])).toBe(false);
  });
});
