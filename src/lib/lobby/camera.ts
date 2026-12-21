import type { Pose, Slot, Vec3 } from "./types";

const VIEW_ANGLE = (35 * Math.PI) / 180;
const VIEW_DISTANCE = 5.5;
const VIEW_HEIGHT = 1.4;
const TARGET_HEIGHT = 0.6;
const OVERVIEW_HEIGHT = 7;
const OVERVIEW_MIN_DISTANCE = 14;
const BOUNDS_MIN_Y = 0.5;
const BOUNDS_MAX_Y = 12;

/** Camera pose for looking at a car: 5.5 m away, 35 degrees off its nose (+Z before rotY). */
export function carViewPose(slot: Slot): Pose {
  const a = slot.rotY + VIEW_ANGLE;
  return {
    target: [slot.x, slot.y + TARGET_HEIGHT * slot.scale, slot.z],
    position: [
      slot.x + Math.sin(a) * VIEW_DISTANCE * slot.scale,
      slot.y + VIEW_HEIGHT * slot.scale,
      slot.z + Math.cos(a) * VIEW_DISTANCE * slot.scale,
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
