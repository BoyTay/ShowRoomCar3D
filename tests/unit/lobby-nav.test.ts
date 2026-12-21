import { describe, expect, test } from "vitest";
import {
  isTypingTarget,
  orderByX,
  readSwipe,
  stepFocus,
  SWIPE_MIN_PX,
} from "@/lib/lobby/nav";
import type { Slot } from "@/lib/lobby/types";

const slot = (x: number): Slot => ({ x, y: 0, z: 0, rotY: 0, scale: 1 });

describe("orderByX", () => {
  test("indices sorted by slot x, ties kept in list order", () => {
    expect(orderByX([slot(6), slot(-12), slot(0), slot(0)])).toEqual([
      1, 2, 3, 0,
    ]);
  });
});

describe("stepFocus", () => {
  // List order is not x order: indices by x are 1 (-12), 2 (0), 0 (6).
  const slots = [slot(6), slot(-12), slot(0)];

  test("next and previous follow slot x", () => {
    expect(stepFocus(slots, 2, 1)).toBe(0);
    expect(stepFocus(slots, 2, -1)).toBe(1);
  });

  test("wraps in both directions", () => {
    expect(stepFocus(slots, 0, 1)).toBe(1);
    expect(stepFocus(slots, 1, -1)).toBe(0);
  });

  test("an index outside the list starts from the first or last car", () => {
    expect(stepFocus(slots, 9, 1)).toBe(1);
    expect(stepFocus(slots, -1, -1)).toBe(0);
  });

  test("empty and single lists", () => {
    expect(stepFocus([], 0, 1)).toBe(-1);
    expect(stepFocus([slot(3)], 0, 1)).toBe(0);
  });
});

describe("readSwipe", () => {
  const base = { dx: 0, dy: 0, ms: 200, pointers: 1 };

  test("a quick horizontal flick past the threshold switches car", () => {
    expect(readSwipe({ ...base, dx: -(SWIPE_MIN_PX + 1) })).toBe(1);
    expect(readSwipe({ ...base, dx: SWIPE_MIN_PX + 1 })).toBe(-1);
  });

  test("short, vertical, multi-finger or slow drags are not swipes", () => {
    expect(readSwipe({ ...base, dx: SWIPE_MIN_PX })).toBe(0);
    expect(readSwipe({ ...base, dx: 80, dy: 70 })).toBe(0);
    expect(readSwipe({ ...base, dx: 80, pointers: 2 })).toBe(0);
    // A long drag is the visitor looking around, not a swipe.
    expect(readSwipe({ ...base, dx: 200, ms: 900 })).toBe(0);
  });
});

describe("isTypingTarget", () => {
  const el = (tagName: string, extra: Record<string, unknown> = {}) =>
    ({ tagName, isContentEditable: false, ...extra }) as unknown as EventTarget;

  test("form fields and editable content keep their keys", () => {
    expect(isTypingTarget(el("INPUT"))).toBe(true);
    expect(isTypingTarget(el("TEXTAREA"))).toBe(true);
    expect(isTypingTarget(el("SELECT"))).toBe(true);
    expect(isTypingTarget(el("DIV", { isContentEditable: true }))).toBe(true);
  });

  test("the hall, its buttons and links are not typing targets", () => {
    expect(isTypingTarget(el("DIV"))).toBe(false);
    expect(isTypingTarget(el("BUTTON"))).toBe(false);
    expect(isTypingTarget(el("A"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
