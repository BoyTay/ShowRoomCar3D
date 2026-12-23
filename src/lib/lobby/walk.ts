import type { Slot } from "./types";

/** Length of the walk from the forecourt into the hall, in seconds. */
export const WALK_SECONDS = 5.6;
/** When the picture starts to fade over into the hall. */
export const VEIL_SECONDS = 5.1;
/** When the glass doors start to open. */
const DOOR_AT = 2.15;
export const LAMP_ROWS = 7;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** How far a movement from `at`, lasting `for_` seconds, has come at `t`. */
const part = (t: number, at: number, for_: number) => clamp((t - at) / for_);
const inOut = (v: number, power: number) =>
  v < 0.5 ? 2 ** (power - 1) * v ** power : 1 - (2 - 2 * v) ** power / 2;
const out = (v: number) => 1 - (1 - v) ** 2;
const mix = (a: number, b: number, v: number) => a + (b - a) * v;

export type WalkFrame = {
  /** How far the camera is along its path, 0 to 1. */
  along: number;
  /** Light running along the floor to the door, 0 to 1. */
  run: number;
  /** Brightness outside: 1 before, dimmer once the visitor is on the way. */
  dusk: number;
  moon: number;
  porch: number;
  /** The doors, 0 shut to 1 open. */
  door: number;
  /** Light of the hall. */
  inside: number;
  /** Ceiling lamps from the door inwards, each 0.6 (dimmed) to 1. */
  rows: number[];
};

/** Everything that changes on the way in, `t` seconds after the button. */
export function walkAt(t: number): WalkFrame {
  const near = 0.5 * inOut(part(t, 0, 2.6), 2);
  const far = 0.5 * inOut(part(t, 2.75, 2.85), 2);
  return {
    along: near + far,
    run: part(t, 0, 1.9) ** 2,
    dusk: mix(1, 0.3, out(part(t, 0.4, 2.4))),
    moon: mix(0.9, 0.35, out(part(t, 0.3, 1.8))),
    porch: mix(14, 1.5, out(part(t, 0.3, 1.8))),
    door: inOut(part(t, DOOR_AT, 1.05), 3),
    inside: mix(0.55, 1, out(part(t, 2.9, 1.8))),
    rows: Array.from({ length: LAMP_ROWS }, (_, i) =>
      mix(0.6, 1, out(part(t, 3 + i * 0.2, 0.35))),
    ),
  };
}

/** A place for a car in the building; `r` turns the car (radians). */
export type Spot = { x: number; y: number; z: number; r: number };

/** The upper floor's height. */
export const UPPER = 4.8;
const TURNTABLE: Spot = { x: 0, y: 0.16, z: -13.5, r: 0.5 };
/** In the order they are given to cars, the most visible from outside first. */
export const SPOTS: readonly Spot[] = [
  TURNTABLE,
  // On plinths right behind the glass.
  { x: -10.6, y: 0.3, z: -3.7, r: 0.62 },
  { x: 10.6, y: 0.3, z: -3.7, r: -0.62 },
  // Upper floor, near the glass.
  { x: -11.2, y: UPPER, z: -6.4, r: 0.8 },
  { x: 11.2, y: UPPER, z: -6.4, r: -0.8 },
  // Ground floor.
  { x: -4.9, y: 0, z: -8.7, r: 0.5 },
  { x: 4.9, y: 0, z: -8.7, r: -0.5 },
  { x: -12.6, y: 0, z: -14.4, r: 0.75 },
  { x: 12.6, y: 0, z: -14.4, r: -0.75 },
  // Upper floor, further in.
  { x: -11.4, y: UPPER, z: -16.4, r: 0.7 },
  { x: 11.4, y: UPPER, z: -16.4, r: -0.7 },
  { x: 0, y: UPPER, z: -21.6, r: 1.571 },
];

/**
 * Which spot each car stands on, seen from outside: the hall's middle car on
 * the turntable facing the door, then its neighbours outwards. The loader
 * fetches the middle car and its neighbours first, so these fill first too.
 */
export function assignSpots(
  cars: { slug: string; slot: Pick<Slot, "x"> }[],
  middle: string | null,
): Map<string, number> {
  const order = [...cars].sort((a, b) => a.slot.x - b.slot.x);
  const at = Math.max(
    0,
    order.findIndex((c) => c.slug === middle),
  );
  const spots = new Map<string, number>();
  const give = (i: number) => {
    const car = order[i];
    if (car && spots.size < SPOTS.length) spots.set(car.slug, spots.size);
  };
  give(at);
  for (let d = 1; d < order.length; d++) {
    give(at - d);
    give(at + d);
  }
  return spots;
}
