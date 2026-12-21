"use client";

import { useFrame } from "@react-three/fiber";
import { useState, type RefObject } from "react";

/** A frame callback that writes the average FPS of each second into `output`. */
function createFpsTick(output: RefObject<HTMLElement | null>) {
  let frames = 0;
  let since: number | null = null;
  return () => {
    const now = performance.now();
    since ??= now;
    frames += 1;
    const elapsed = now - since;
    if (elapsed < 1000) return;
    if (output.current)
      output.current.textContent = `${Math.round((frames * 1000) / elapsed)} FPS`;
    frames = 0;
    since = now;
  };
}

/**
 * Counts frames inside the Canvas and writes the 1-second average into a DOM
 * element (no React state, so the meter does not re-render the scene). Only
 * mounted with `?debug=fps`, where the Canvas runs frameloop="always".
 */
export function FpsCounter({
  output,
}: {
  output: RefObject<HTMLElement | null>;
}) {
  const [tick] = useState(() => createFpsTick(output));
  useFrame(tick);
  return null;
}

/** The DOM half of the meter: bottom-left corner of the hall; empty until the first second. */
export function FpsMeter({
  ref,
}: {
  ref: RefObject<HTMLOutputElement | null>;
}) {
  return (
    <output
      ref={ref}
      data-testid="fps-meter"
      className="pointer-events-none absolute bottom-2 left-2 z-[2] rounded bg-black/60 px-2 py-1 font-mono text-xs text-white empty:hidden"
    />
  );
}
