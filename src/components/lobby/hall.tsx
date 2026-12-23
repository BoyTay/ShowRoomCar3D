"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, type RefObject } from "react";
import { gate } from "@/lib/lobby/gate";
import { AdaptiveQuality } from "./adaptive-quality";
import {
  LabelLayerContext,
  LobbyLabelDock,
  useNarrowScreen,
} from "./car-label";
import { LoadingOverlay } from "./loading-overlay";
import { LobbyCamera } from "./lobby-camera";
import { LobbyCarList } from "./lobby-car-list";
import { LobbyScene } from "./lobby-scene";
import { useLobby } from "./lobby-store";

/*
 * The hall itself, apart from the building outside: a file of its own, so the
 * first picture does not wait for the camera controls, labels and shadows that
 * only the hall needs.
 */

/** Two or three frames: the hall is there, its photos may still come. */
const UNCOVER_MS = 120;

/** Low quality and narrow screens pin the label to the bottom of the hero. */
function useDocked() {
  const quality = useLobby((s) => s.quality);
  const narrow = useNarrowScreen();
  return quality === "low" || narrow;
}

/** The half inside the Canvas. */
export function HallScene({
  overlay,
  measure,
}: {
  overlay: RefObject<HTMLDivElement | null>;
  measure: boolean;
}) {
  const docked = useDocked();
  const layer = useMemo(() => ({ overlay, docked }), [overlay, docked]);
  const invalidate = useThree((s) => s.invalidate);

  // Uncover the picture once the hall has been drawn.
  useEffect(() => {
    invalidate();
    const id = setTimeout(() => gate.getState().setVeil(false), UNCOVER_MS);
    return () => clearTimeout(id);
  }, [invalidate]);

  return (
    <LabelLayerContext.Provider value={layer}>
      <LobbyCamera />
      <AdaptiveQuality measure={measure} />
      <LobbyScene />
    </LabelLayerContext.Provider>
  );
}

/** The half over the Canvas. */
export function HallOverlay({
  overlay,
}: {
  overlay: RefObject<HTMLDivElement | null>;
}) {
  const docked = useDocked();
  return (
    <>
      {/* Keeps the names below readable over the lit podiums. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-linear-to-t from-black/90 via-black/70 to-transparent" />
      {/* isolate: the labels' z-index stays inside this layer. */}
      <div
        ref={overlay}
        className="pointer-events-none absolute inset-0 isolate"
      />
      {docked ? <LobbyLabelDock /> : null}
      <LoadingOverlay />
      <LobbyCarList />
    </>
  );
}
