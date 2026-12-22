import type { Pose, Vec3 } from "@/lib/lobby/types";

export const SEAT_NAMES = ["driver", "passenger"] as const;
export type SeatName = (typeof SEAT_NAMES)[number];

/** A seated person's eyes (metres), and where they face: 0 is +z, the nose. */
export type Seat = { name: SeatName; eye: Vec3; heading: number };

/**
 * The camera turns about a point this far ahead of it (metres): near enough
 * to nothing that turning it is looking around, not moving.
 */
export const LOOK_DISTANCE = 0.01;
/** A first glance slightly down, over the dashboard (radians). */
const GLANCE_DOWN = 0.12;
const MIN_FOV = 60;
const MAX_FOV = 85;
/** What an upright phone should still show from side to side, in degrees. */
const MIN_FOV_ACROSS = 55;

const RAD = Math.PI / 180;

/** Camera pose of someone just seated, looking ahead. */
export function seatPose({ eye, heading }: Seat): Pose {
  const [x, y, z] = eye;
  const flat = LOOK_DISTANCE * Math.cos(GLANCE_DOWN);
  return {
    target: [x, y, z],
    position: [
      x - Math.sin(heading) * flat,
      y + LOOK_DISTANCE * Math.sin(GLANCE_DOWN),
      z - Math.cos(heading) * flat,
    ],
  };
}

/** Vertical field of view inside the car, wider on narrow screens. */
export function seatFov(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0) return MIN_FOV;
  const tall = Math.atan(Math.tan((MIN_FOV_ACROSS / 2) * RAD) / aspect) / RAD;
  return Math.min(MAX_FOV, Math.max(MIN_FOV, 2 * tall));
}
