"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { useLobbyStore } from "./lobby-store";
import {
  applyContextLost,
  applyPerformanceFallback,
  FPS_THRESHOLD,
} from "./performance";

const SAMPLE_MS = 250;
/** Samples per verdict: two seconds of continuous motion. */
const SAMPLES = 8;
/** Declines are acted on one by one; past this many flips the monitor gives up. */
const FLIPFLOPS = 3;
// Only the lower bound matters: the hall never climbs back to a higher quality.
const bounds = () => [FPS_THRESHOLD, Infinity] as [number, number];

type MotionEvents = {
  addEventListener(type: "wake" | "sleep", listener: () => void): void;
  removeEventListener(type: "wake" | "sleep", listener: () => void): void;
};

/**
 * True while the camera moves, which is when a frameloop="demand" Canvas
 * draws frames in a row. A still hall draws none, and a monitor left running
 * across that gap would read the pause as one very slow frame.
 */
function useCameraMoving() {
  const controls = useThree(
    (s) => s.controls,
  ) as unknown as MotionEvents | null;
  const [run, setRun] = useState(0);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!controls) return;
    const wake = () => {
      setRun((n) => n + 1);
      setMoving(true);
    };
    const sleep = () => setMoving(false);
    controls.addEventListener("wake", wake);
    controls.addEventListener("sleep", sleep);
    return () => {
      controls.removeEventListener("wake", wake);
      controls.removeEventListener("sleep", sleep);
    };
  }, [controls]);

  return { run, moving };
}

/** Test-only: plays a sustained decline, one step every `FORCED_STEP_MS`. */
const FORCED_STEP_MS = 800;
function ForcedDecline() {
  const store = useLobbyStore();
  useEffect(() => {
    const id = setInterval(
      () => applyPerformanceFallback(store),
      FORCED_STEP_MS,
    );
    return () => clearInterval(id);
  }, [store]);
  return null;
}

/**
 * Inside the Canvas: watches the frame rate while the camera moves and steps
 * the hall down when it stays under 30 FPS (high → low quality → 2D), and
 * falls back to 2D when the WebGL context is really lost.
 *
 * `measure` is false for the `?debug=fps` Canvas: that one is a measuring
 * tool and must never change quality under the person reading the meter.
 * `forceDecline` (`?adapt=force-decline`) replaces the measurement with a
 * steady decline, so tests reach the fallback without depending on the
 * machine's speed; it changes nothing unless someone opts in with the flag.
 */
export function AdaptiveQuality({
  measure,
  forceDecline,
}: {
  measure: boolean;
  forceDecline: boolean;
}) {
  const store = useLobbyStore();
  const gl = useThree((s) => s.gl);
  const { run, moving } = useCameraMoving();

  // The browser's own event, while this Canvas is mounted: tearing the Canvas
  // down on purpose removes the listener before R3F releases the context.
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => applyContextLost(store);
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, store]);

  if (forceDecline) return <ForcedDecline />;
  if (!measure || !moving) return null;
  return (
    <PerformanceMonitor
      // A new motion starts a new measurement.
      key={run}
      ms={SAMPLE_MS}
      iterations={SAMPLES}
      bounds={bounds}
      flipflops={FLIPFLOPS}
      onDecline={() => applyPerformanceFallback(store)}
      onFallback={() => applyPerformanceFallback(store)}
    />
  );
}
