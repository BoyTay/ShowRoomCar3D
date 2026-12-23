/** Length of the walk from the forecourt into the hall, in seconds. */
export const WALK_SECONDS = 5.6;
/** When the glass doors start to open. */
export const DOOR_AT = 2.15;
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
