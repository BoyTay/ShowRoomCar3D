import { byWalk } from "./spots";
import type { Slot } from "./types";

/** A horizontal touch swipe must travel further than this to switch car. */
export const SWIPE_MIN_PX = 60;
/** Longer than this, a one-finger drag is the visitor looking around. */
export const SWIPE_MAX_MS = 500;

/** Indices of the slots, floor by floor and left to right; ties keep list order. */
export function walkOrder(slots: Slot[]): number[] {
  return slots
    .map((slot, index) => ({ slot, index }))
    .sort((a, b) => byWalk(a.slot, b.slot))
    .map((s) => s.index);
}

/**
 * The car ← (dir -1) or → (dir 1) moves to from `index`, walking the hall
 * in that order and wrapping round at both ends. -1 for an empty hall.
 */
export function stepFocus(slots: Slot[], index: number, dir: 1 | -1): number {
  const order = walkOrder(slots);
  if (order.length === 0) return -1;
  const at = order.indexOf(index);
  if (at === -1) return dir === 1 ? order[0]! : order[order.length - 1]!;
  return order[(at + dir + order.length) % order.length]!;
}

/**
 * What a finished touch gesture means: 1 next car (swipe left), -1 previous
 * (swipe right), 0 not a swipe. Only a quick, mostly horizontal, one-finger
 * flick counts; slower drags rotate the camera instead.
 */
export function readSwipe(g: {
  dx: number;
  dy: number;
  ms: number;
  pointers: number;
}): 1 | -1 | 0 {
  if (g.pointers !== 1 || g.ms > SWIPE_MAX_MS) return 0;
  if (Math.abs(g.dx) <= SWIPE_MIN_PX) return 0;
  if (Math.abs(g.dx) < Math.abs(g.dy) * 2) return 0;
  return g.dx < 0 ? 1 : -1;
}

/** True when a key press belongs to a text field, not to the hall. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as { tagName?: unknown; isContentEditable?: unknown };
  if (el.isContentEditable === true) return true;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT"
  );
}
