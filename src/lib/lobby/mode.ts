import type { Mode, Quality } from "./types";

export type ModeReason = "no-webgl2" | "saved" | "weak-device" | "default";

export type ModeInput = {
  webgl2: boolean;
  saved: Mode | null;
  saveData: boolean;
  deviceMemory?: number;
  cores?: number;
  coarsePointer: boolean;
  viewportWidth: number;
};

const WEAK_DEVICE_MEMORY_GB = 2;
const WEAK_CORES = 2;
const NARROW_VIEWPORT_PX = 768;

function isWeakDevice(i: ModeInput): boolean {
  return (
    i.saveData ||
    (i.deviceMemory !== undefined && i.deviceMemory <= WEAK_DEVICE_MEMORY_GB) ||
    (i.cores !== undefined && i.cores <= WEAK_CORES)
  );
}

/** Chooses the lobby mode and render quality before anything 3D is loaded. */
export function pickInitialMode(i: ModeInput): {
  mode: Mode;
  quality: Quality;
  reason: ModeReason;
} {
  const weak = isWeakDevice(i);
  const lowQuality =
    weak || i.coarsePointer || i.viewportWidth < NARROW_VIEWPORT_PX;
  const quality: Quality = lowQuality ? "low" : "high";

  if (!i.webgl2) return { mode: "2d", quality: "low", reason: "no-webgl2" };
  if (i.saved) return { mode: i.saved, quality, reason: "saved" };
  if (weak) return { mode: "2d", quality: "low", reason: "weak-device" };
  return { mode: "3d", quality, reason: "default" };
}

/** What to do when the frame rate stays under the threshold: drop quality, then drop 3D. */
export function onPerformanceFallback(
  q: Quality,
): { quality: Quality } | { mode: "2d" } {
  return q === "high" ? { quality: "low" } : { mode: "2d" };
}
