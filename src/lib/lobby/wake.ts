/** The camera is nearly there before the car's lamps come on. */
const WAIT = 0.75;
/** A first flash, almost dark again, then on: [seconds, strength]. */
const STEPS = [
  [WAIT, 0],
  [WAIT + 0.12, 0.55],
  [WAIT + 0.28, 0.16],
  [WAIT + 0.73, 1],
] as const;

/** Strength of a car's lamps, 0 to 1, `t` seconds after it was picked. */
export function wakeAt(t: number): number {
  let [from, before]: readonly [number, number] = STEPS[0];
  for (const [at, strength] of STEPS) {
    if (t < at) {
      const part = Math.max(0, (t - from) / (at - from));
      return before + (strength - before) * part;
    }
    [from, before] = [at, strength];
  }
  return before;
}

/** `value` moved towards `goal` by at most `step`. */
export const toward = (value: number, goal: number, step: number) =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);

/** What the hall looks like with a car picked, `mood` 0 (none) to 1. */
export function hallMood(mood: number) {
  const m = mood * mood * (3 - 2 * mood);
  return {
    rows: 1 - 0.72 * m,
    walls: 0.95 - 0.58 * m,
    inside: 1 - 0.5 * m,
    /** What the paint reflects. */
    studio: 0.8 - 0.38 * m,
    /** Lamps over the picked car, and over all others. */
    picked: 1 + 0.25 * m,
    others: 1 - 0.8 * m,
  };
}
