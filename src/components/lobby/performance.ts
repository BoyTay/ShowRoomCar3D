import type { StoreApi } from "zustand/vanilla";
import { onPerformanceFallback } from "@/lib/lobby/mode";
import type { LobbyState } from "./lobby-store";

/** Below this frame rate the hall counts as not smooth. */
export const FPS_THRESHOLD = 30;

/**
 * The frame rate stayed under the threshold: drop to low quality first, and
 * to the 2D grid when it is low already. Neither is remembered (the mode is
 * saved only for an explicit "user" choice), so the next visit tries again.
 */
export function applyPerformanceFallback(store: StoreApi<LobbyState>) {
  const s = store.getState();
  if (s.mode !== "3d") return;
  const next = onPerformanceFallback(s.quality);
  if ("quality" in next) s.setQuality(next.quality);
  else s.setMode("2d", "fps");
}

/** The hall's WebGL context was lost: only while the 3D hall is showing. */
export function applyContextLost(store: StoreApi<LobbyState>) {
  const s = store.getState();
  if (s.mode === "3d") s.setMode("2d", "context-lost");
}
