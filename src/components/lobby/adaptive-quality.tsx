"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { useLobbyStore } from "./lobby-store";
import { applyPerformanceFallback, FPS_THRESHOLD } from "./performance";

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

/**
 * Inside the Canvas: watches the frame rate while the camera moves and steps
 * the hall down when it stays under 30 FPS (high → low quality → 2D).
 *
 * `measure` is false for the `?debug=fps` Canvas: that one is a measuring
 * tool and must never change quality under the person reading the meter.
 */
export function AdaptiveQuality({ measure }: { measure: boolean }) {
  const store = useLobbyStore();
  const { run, moving } = useCameraMoving();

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
