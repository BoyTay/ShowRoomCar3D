import { describe, expect, test } from "vitest";
import { LAMP_ROWS, WALK_SECONDS, walkAt } from "@/lib/lobby/walk";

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
