import { floorOf, spotOf, UPPER, type Floor, type SpotId } from "./spots";
import type { Pose, Vec3 } from "./types";

/**
 * What a car has to fit in: the canvas' width over its height, whether the
 * open car's panel is a sheet over its lower half (phones), and otherwise the
 * share of the width that panel covers on the right (0 when closed).
 */
export type CarFrame = { aspect: number; sheet: boolean; covered: number };

/** Where in the hall the visitor stands: at a car, or at a floor's first view. */
export type HallView = { car: SpotId; open: boolean } | { floor: Floor };

export const floorOfView = (view: HallView): Floor =>
  "car" in view ? floorOf(spotOf(view.car)) : view.floor;

/** Narrower than this over its height, the screen counts as upright. */
export const UPRIGHT = 0.8;

/** Where the walk in ends: just inside the doors. */
export const HOME: Pose = {
  position: [0, 2.35, -3],
  target: [0, 1.35, -14.5],
};

/** Up the left staircase, between the two floors' first views. */
const STAIRS: Vec3[] = [
  [-3.4, 1.95, -8.4],
  [-6.4, 2.3, -12.4],
  [-6.65, 6.3, -18.8],
  [-3.4, UPPER + 1.75, -20.3],
];
/** Through the open middle, on the way to a car on the other floor. */
const OPENING: Vec3 = [0, 5.6, -9.5];

/**
 * The first view of a floor. Upstairs that is the middle of the gallery,
 * looking out through the glass; on an upright screen, at `near`, a car there.
 */
export function floorPose(floor: Floor, aspect: number, near?: SpotId): Pose {
  if (floor === 1) return HOME;
  const car = near && aspect < UPRIGHT ? spotOf(near) : null;
  return {
    position: [0, UPPER + 1.75, -19.5],
    target: car ? [car.x * 0.9, UPPER + 0.8, car.z] : [0, UPPER + 0.75, -6],
  };
}

/** Camera pose for one car, from the side the hall is open to. */
export function spotPose(id: SpotId, frame: CarFrame): Pose {
  const { x, y, z } = spotOf(id);
  let [ax, az] = [-x, -2 - z];
  if (id === "T1") [ax, az] = [0.45, 1];
  // By the glass upstairs: from over the opening, or one would stand outside.
  else if (y > 1 && z > -10) [ax, az] = [-Math.sign(x), 0.32];
  else if (y > 1) [ax, az] = [-Math.sign(x) * 0.38, 1];
  const length = Math.hypot(ax, az);
  const upright = frame.aspect < UPRIGHT;
  const away = (upright ? 9.4 : 6.6) / length;
  const lift = upright ? (frame.sheet ? -2.8 : -0.3) : 0.45;
  // From across the opening one looks over the handrail, not through it.
  const overRail = y > 1 && (id === "L1" || z > -10);
  const eye = overRail ? (upright ? 3.5 : 2.75) : upright ? 2.2 : 1.65;
  return {
    position: [x + ax * away, y + eye, z + az * away],
    target: [x, y + lift, z],
  };
}

/** Points to pass between two views, so that the camera never goes through a floor. */
export function wayBetween(from: Floor, to: Floor, toCar: boolean): Vec3[] {
  if (from === to) return [];
  if (toCar) return [OPENING];
  return to === 2 ? STAIRS : STAIRS.toReversed();
}

/** Seconds a flight takes. */
export function flightSeconds(way: Vec3[]): number {
  return way.length > 1 ? 3.6 : way.length ? 2.2 : 1.5;
}

/** Half the opening between the floors, and where the back gallery starts. */
const VOID_X = 7.5;
const VOID_BACK = -19;
const SLAB_Y = 4.6;

/** True when the upper floor lies between the two points. */
export function floorHides([ax, ay, az]: Vec3, [bx, by, bz]: Vec3): boolean {
  if ((ay - SLAB_Y) * (by - SLAB_Y) >= 0) return false;
  const at = (SLAB_Y - ay) / (by - ay);
  const x = ax + (bx - ax) * at;
  const z = az + (bz - az) * at;
  return z < 0 && (Math.abs(x) > VOID_X || z < VOID_BACK);
}
