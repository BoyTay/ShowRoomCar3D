import { describe, expect, test } from "vitest";
import {
  byWalk,
  firstCar,
  floorOf,
  isSpotId,
  slotOf,
  SPOTS,
  type SpotId,
} from "@/lib/lobby/spots";

describe("the hall's places", () => {
  test("seven on the ground floor, five upstairs", () => {
    const floors = SPOTS.map(floorOf);
    expect(floors.filter((f) => f === 1)).toHaveLength(7);
    expect(floors.filter((f) => f === 2)).toHaveLength(5);
  });

  test("cars keep apart from each other and from the stairs", () => {
    for (const a of SPOTS) {
      for (const b of SPOTS)
        if (a !== b && floorOf(a) === floorOf(b))
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(5);
      // The stairs: 1.5 m wide at x = 6.65, from z = -13.3 to -19.
      if (floorOf(a) === 2) continue;
      const dx = Math.max(0, Math.abs(Math.abs(a.x) - 6.65) - 0.75);
      const dz = Math.max(0, -19 - a.z, a.z + 13.3);
      expect(Math.hypot(dx, dz)).toBeGreaterThan(3);
    }
  });

  test("only known names are places", () => {
    expect(isSpotId("T1")).toBe(true);
    for (const v of ["T8", "", null, undefined, "toString"])
      expect(isSpotId(v)).toBe(false);
  });

  test("walking order: floor by floor, left to right", () => {
    const ids: SpotId[] = ["L4", "T5", "L5", "T1", "T4"];
    ids.sort((a, b) => byWalk(slotOf(a), slotOf(b)));
    expect(ids).toEqual(["T4", "T1", "T5", "L4", "L5"]);
  });

  test("the first car is the one most visible from the door", () => {
    const cars = (["L4", "T5", "T4"] as const).map((spot) => ({ spot }));
    expect(firstCar(cars)).toBe(2);
    expect(firstCar([])).toBe(0);
  });
});
