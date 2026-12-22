const ramp = (t: number, from: number, to: number) => {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/**
 * How bright the car's lamps and the room are, `t` seconds into the opening
 * (0 dark, 1 full). The lamps fade as the room lights up, because the visitor
 * then finds them switched off.
 */
export function openingLevels(t: number): {
  lamps: number;
  room: number;
  done: boolean;
} {
  return {
    lamps: ramp(t, 0.3, 1.2) * (1 - ramp(t, 2.4, 3.1)),
    room: ramp(t, 1.5, 3),
    done: t >= 3.1,
  };
}
