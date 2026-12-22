import type { Pose, Slot, Vec3 } from "./types";

const VIEW_ANGLE = (35 * Math.PI) / 180;
const VIEW_DISTANCE = 5.5;
const VIEW_HEIGHT = 1.4;
const TARGET_HEIGHT = 0.6;
/** On a screen narrower than this over the distance, the car would be cut off. */
const FIT_WIDTH = 6.2;
/** With the row of cars below it, the car needs a little more air. */
const FRAMED_DISTANCE = 6.8;
/** How far below the car to aim, per metre: above the row of cars, or above a sheet. */
const ROW_DROP = 0.05;
const SHEET_DROP = 0.17;
/** Width of the view per metre of distance and unit of aspect (40 degree lens). */
const VIEW_WIDTH = 2 * Math.tan((20 * Math.PI) / 180);
const OVERVIEW_HEIGHT = 7;
const OVERVIEW_MIN_DISTANCE = 14;
const BOUNDS_MIN_Y = 0.5;
const BOUNDS_MAX_Y = 12;

/**
 * What the car has to fit in: the canvas' width over its height, whether the
 * open car's panel is a sheet over its lower half (phones), and otherwise the
 * share of the width that panel covers on the right (0 when closed).
 */
export type CarFrame = { aspect: number; sheet: boolean; covered: number };

/**
 * Camera pose for looking at a car: 5.5 m away, 35 degrees off its nose (+Z
 * before rotY). On an upright screen it steps back, along the same line, until
 * the whole car fits. It aims off the car to keep it clear of the panel.
 */
export function carViewPose(slot: Slot, frame?: CarFrame): Pose {
  const a = slot.rotY + VIEW_ANGLE;
  const distance = frame
    ? Math.max(FRAMED_DISTANCE, FIT_WIDTH / frame.aspect)
    : VIEW_DISTANCE;
  const height = VIEW_HEIGHT * (distance / VIEW_DISTANCE);
  const drop = frame ? (frame.sheet ? SHEET_DROP : ROW_DROP) : 0;
  const aim = TARGET_HEIGHT - distance * drop;
  const side = frame
    ? (frame.covered / 2) * VIEW_WIDTH * distance * frame.aspect * slot.scale
    : 0;
  return {
    target: [
      slot.x + Math.cos(a) * side,
      slot.y + aim * slot.scale,
      slot.z - Math.sin(a) * side,
    ],
    position: [
      slot.x + Math.sin(a) * distance * slot.scale,
      slot.y + height * slot.scale,
      slot.z + Math.cos(a) * distance * slot.scale,
    ],
  };
}

/** Camera pose that frames every slot from the front. */
export function lobbyOverviewPose(slots: Slot[]): Pose {
  if (slots.length === 0) {
    return {
      position: [0, OVERVIEW_HEIGHT, OVERVIEW_MIN_DISTANCE],
      target: [0, TARGET_HEIGHT, 0],
    };
  }
  const xs = slots.map((s) => s.x);
  const zs = slots.map((s) => s.z);
  const cx = xs.reduce((a, b) => a + b, 0) / slots.length;
  const cz = zs.reduce((a, b) => a + b, 0) / slots.length;
  const span = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...zs) - Math.min(...zs),
  );
  return {
    target: [cx, TARGET_HEIGHT, cz],
    position: [
      cx,
      OVERVIEW_HEIGHT,
      cz + Math.max(OVERVIEW_MIN_DISTANCE, span * 1.1),
    ],
  };
}

/** Box the free camera is clamped to: the slots' extent plus a margin. */
export function lobbyBounds(
  slots: Slot[],
  margin = 8,
): { min: Vec3; max: Vec3 } {
  const xs = slots.length ? slots.map((s) => s.x) : [0];
  const zs = slots.length ? slots.map((s) => s.z) : [0];
  return {
    min: [Math.min(...xs) - margin, BOUNDS_MIN_Y, Math.min(...zs) - margin],
    max: [Math.max(...xs) + margin, BOUNDS_MAX_Y, Math.max(...zs) + margin],
  };
}
