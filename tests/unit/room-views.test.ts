import { describe, expect, it } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  nearestTurn,
  ROOM_FOV,
  ROOM_MAX_DISTANCE,
  ROOM_MIN_DISTANCE,
  ROOM_VIEWS,
  roomViewPose,
} from "@/lib/configurator/views";
import type { Vec3 } from "@/lib/lobby/types";

const CAR: Vec3 = [2, 1.2, 4.6];

/** The largest |x| or |y| of the car's box corners on screen (1 = the edge). */
function reach(view: (typeof ROOM_VIEWS)[number], aspect: number): number {
  const pose = roomViewPose(view, CAR, aspect);
  const camera = new PerspectiveCamera(ROOM_FOV, aspect, 0.1, 200);
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
  camera.updateMatrixWorld();
  let max = 0;
  for (const x of [-1, 1])
    for (const y of [0, 1.2])
      for (const z of [-2.3, 2.3]) {
        const p = new Vector3(x, y, z).project(camera);
        max = Math.max(max, Math.abs(p.x), Math.abs(p.y));
      }
  return max;
}

describe("roomViewPose", () => {
  it.each(ROOM_VIEWS)("%s frames the whole car on any screen", (view) => {
    for (const aspect of [0.7, 1, 1.8, 2.6]) {
      expect(reach(view, aspect)).toBeLessThan(1);
      // And does not leave it tiny either.
      expect(reach(view, aspect)).toBeGreaterThan(0.6);
    }
  });

  it("looks at the nose from +z and at the tail from -z", () => {
    expect(roomViewPose("front", CAR, 1.8).position[2]).toBeGreaterThan(2.3);
    expect(roomViewPose("rear", CAR, 1.8).position[2]).toBeLessThan(-2.3);
  });

  it("stays inside the orbit limits and survives an empty box", () => {
    for (const size of [CAR, [0, 0, 0], [NaN, 1, 1], [40, 9, 90]] as Vec3[]) {
      const { position: p, target: t } = roomViewPose("side", size, 1.5);
      const d = Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
      expect(d).toBeGreaterThanOrEqual(ROOM_MIN_DISTANCE - 1e-6);
      expect(d).toBeLessThanOrEqual(ROOM_MAX_DISTANCE + 1e-6);
    }
  });
});

describe("nearestTurn", () => {
  const TURN = 2 * Math.PI;

  it("drops the full turns auto-rotation piled up", () => {
    expect(nearestTurn(5 * TURN + 0.3, 0)).toBeCloseTo(0.3);
    expect(nearestTurn(-3 * TURN - 0.3, 0)).toBeCloseTo(-0.3);
  });

  it("leaves at most half a turn to fly, whichever way is shorter", () => {
    for (let current = -20; current <= 20; current += 0.37)
      for (const target of [-3, 0, 0.7, Math.PI]) {
        const start = nearestTurn(current, target);
        expect(Math.abs(start - target)).toBeLessThanOrEqual(Math.PI + 1e-9);
        // Still the same direction in space.
        expect(Math.cos(start)).toBeCloseTo(Math.cos(current));
        expect(Math.sin(start)).toBeCloseTo(Math.sin(current));
      }
  });
});
