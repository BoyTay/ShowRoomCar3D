import { describe, expect, it } from "vitest";
import {
  STAGE_MAX_DISTANCE,
  STAGE_MIN_DISTANCE,
  stageCameraPose,
} from "@/lib/lobby/stage-view";

const distance = ({
  position: p,
  target: t,
}: ReturnType<typeof stageCameraPose>) =>
  Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);

describe("stageCameraPose", () => {
  it("orbits between 3 and 12 metres", () => {
    expect(STAGE_MIN_DISTANCE).toBe(3);
    expect(STAGE_MAX_DISTANCE).toBe(12);
  });

  it("frames a 4.5 m car from a distance that fits it, aimed at its middle", () => {
    const pose = stageCameraPose([2, 1.2, 4.5]);
    expect(pose.target).toEqual([0, 0.6, 0]);
    const d = distance(pose);
    expect(d).toBeGreaterThan(4.5);
    expect(d).toBeLessThanOrEqual(STAGE_MAX_DISTANCE);
    // Above the floor, looking slightly down.
    expect(pose.position[1]).toBeGreaterThan(pose.target[1]);
  });

  it("clamps tiny and huge models to the orbit limits", () => {
    expect(distance(stageCameraPose([0.1, 0.1, 0.1]))).toBeCloseTo(
      STAGE_MIN_DISTANCE,
      5,
    );
    expect(distance(stageCameraPose([40, 10, 80]))).toBeCloseTo(
      STAGE_MAX_DISTANCE,
      5,
    );
  });

  it("falls back to a car-sized view for an empty or broken box", () => {
    const fallback = stageCameraPose([2, 1.2, 4.5]);
    expect(stageCameraPose([0, 0, 0])).toEqual(fallback);
    expect(stageCameraPose([NaN, 1, 1])).toEqual(fallback);
  });
});
