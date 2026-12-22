import type { Pose, Vec3 } from "@/lib/lobby/types";

/** Vertical field of view of the room's camera, in degrees. */
export const ROOM_FOV = 35;
/** Orbit limits (metres). */
export const ROOM_MIN_DISTANCE = 2.5;
export const ROOM_MAX_DISTANCE = 22;

export const ROOM_VIEWS = ["quarter", "front", "side", "rear", "top"] as const;
export type RoomView = (typeof ROOM_VIEWS)[number];

/** Used when a model has no usable bounding box: a typical car. */
const FALLBACK_SIZE: Vec3 = [2, 1.2, 4.5];
/** Air around the car: 1 would touch the edges. */
const MARGIN = 1.12;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Direction of each view. Azimuth 0 faces the car's nose (+z). */
const ANGLES: Record<RoomView, { azimuth: number; elevation: number }> = {
  quarter: { azimuth: rad(40), elevation: rad(12) },
  front: { azimuth: 0, elevation: rad(8) },
  side: { azimuth: rad(90), elevation: rad(6) },
  rear: { azimuth: rad(180), elevation: rad(8) },
  // From the side, so the car lies along the screen.
  top: { azimuth: rad(90), elevation: rad(80) },
};

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Camera pose showing a whole car of `size` (width, height, length; standing
 * centred on the floor) from `view`, on a screen of the given aspect ratio. The
 * distance is the smallest at which all eight corners of its box fit.
 */
export function roomViewPose(view: RoomView, size: Vec3, aspect: number): Pose {
  const usable =
    size.every((v) => Number.isFinite(v) && v >= 0) && Math.max(...size) > 0;
  const [w, h, l] = usable ? size : FALLBACK_SIZE;
  const { azimuth, elevation } = ANGLES[view];
  const [sa, ca] = [Math.sin(azimuth), Math.cos(azimuth)];
  const [se, ce] = [Math.sin(elevation), Math.cos(elevation)];
  // Camera axes: from the car towards the camera, right, and up.
  const back: Vec3 = [ce * sa, se, ce * ca];
  const right: Vec3 = [ca, 0, -sa];
  const up: Vec3 = [-se * sa, ce, -se * ca];

  const tanV = Math.tan(rad(ROOM_FOV) / 2) / MARGIN;
  const tanH = tanV * (Number.isFinite(aspect) && aspect > 0 ? aspect : 1);
  let distance = ROOM_MIN_DISTANCE;
  for (const x of [-w / 2, w / 2])
    for (const y of [-h / 2, h / 2])
      for (const z of [-l / 2, l / 2]) {
        const corner: Vec3 = [x, y, z];
        const depth = dot(corner, back);
        distance = Math.max(
          distance,
          depth + Math.abs(dot(corner, right)) / tanH,
          depth + Math.abs(dot(corner, up)) / tanV,
        );
      }
  distance = Math.min(distance, ROOM_MAX_DISTANCE);

  const target: Vec3 = [0, h / 2, 0];
  return {
    target,
    position: [
      back[0] * distance,
      target[1] + back[1] * distance,
      back[2] * distance,
    ],
  };
}

/**
 * The same azimuth as `current`, written so that it is at most half a turn from
 * `target`. The camera keeps counting turns: without this, picking a view after
 * a few laps of auto-rotation would wind all of them back.
 */
export function nearestTurn(current: number, target: number): number {
  const turn = 2 * Math.PI;
  return current - turn * Math.round((current - target) / turn);
}
