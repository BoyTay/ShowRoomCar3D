"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { useLobbyStore } from "./lobby-store";
import { applyContextLost, applyPerformanceFallback } from "./performance";

/** Test-only: plays a sustained decline, one step every `FORCED_STEP_MS`. */
const FORCED_STEP_MS = 800;

/**
 * Falls back to 2D when the WebGL context is really lost, for the building and
 * the hall alike. `forceDecline` (`?adapt=force-decline`) plays a steady
 * decline of the frame rate, so tests reach the fallback without depending on
 * the machine's speed; it changes nothing unless someone opts in with the flag.
 */
export function CanvasGuard({ forceDecline }: { forceDecline: boolean }) {
  const store = useLobbyStore();
  const gl = useThree((s) => s.gl);

  // The browser's own event, while this Canvas is mounted: tearing the Canvas
  // down on purpose removes the listener before R3F releases the context.
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => applyContextLost(store);
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, store]);

  useEffect(() => {
    if (!forceDecline) return;
    const id = setInterval(
      () => applyPerformanceFallback(store),
      FORCED_STEP_MS,
    );
    return () => clearInterval(id);
  }, [forceDecline, store]);

  return null;
}
