"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { lobbyOverviewPose } from "@/lib/lobby/camera";
import { AdaptiveQuality } from "./adaptive-quality";
import {
  LabelLayerContext,
  LobbyLabelDock,
  useNarrowScreen,
} from "./car-label";
import { FpsCounter, FpsMeter } from "./fps-meter";
import { LoadingOverlay } from "./loading-overlay";
import { LobbyCamera } from "./lobby-camera";
import { LobbyCarList } from "./lobby-car-list";
import { LobbyScene } from "./lobby-scene";
import { useLobby } from "./lobby-store";

function debugFps(): boolean {
  try {
    return new URLSearchParams(location.search).get("debug") === "fps";
  } catch {
    return false;
  }
}

/** Test-only opt-in: plays a steady FPS decline (see AdaptiveQuality). */
function forceDecline(): boolean {
  try {
    return (
      new URLSearchParams(location.search).get("adapt") === "force-decline"
    );
  } catch {
    return false;
  }
}

/**
 * The 3D hall. Loaded only through next/dynamic (ssr: false) from LobbyIsland,
 * so nothing of three/R3F reaches the initial bundle of `/`.
 */
export default function LobbyCanvas() {
  const quality = useLobby((s) => s.quality);
  const cars = useLobby((s) => s.cars);
  const ready = useLobby((s) => s.ready);
  // The camera starts at the overview; LobbyCamera's CameraControls take over.
  const overview = useMemo(
    () => lobbyOverviewPose(cars.map((c) => c.slot)),
    [cars],
  );
  // ssr: false, so location exists on the first render.
  const [fps] = useState(debugFps);
  const [forced] = useState(forceDecline);
  const fpsRef = useRef<HTMLOutputElement>(null);
  // The drei <Html> labels portal into this layer laid over the canvas.
  const overlayRef = useRef<HTMLDivElement>(null);
  // Low quality and narrow screens pin the label to the bottom of the hero.
  const narrow = useNarrowScreen();
  const docked = quality === "low" || narrow;
  const layer = useMemo(() => ({ overlay: overlayRef, docked }), [docked]);
  // Changes only if this component mounts again (lets tests spot a remount).
  const [canvasId] = useState(() => Math.random().toString(36).slice(2));

  useEffect(() => {
    if (ready) performance.mark("lobby-ready");
  }, [ready]);

  return (
    <div
      className="absolute inset-0"
      data-lobby-ready={ready ? "true" : "false"}
      data-quality={quality}
    >
      <LabelLayerContext.Provider value={layer}>
        <Canvas
          data-testid="lobby-canvas"
          data-canvas-id={canvasId}
          aria-hidden="true"
          frameloop={fps ? "always" : "demand"}
          dpr={quality === "high" ? [1, 2] : 1}
          shadows={false}
          camera={{ fov: 40, position: overview.position }}
          style={{ position: "absolute", inset: 0 }}
          onCreated={({ camera }) => {
            camera.lookAt(...overview.target);
            performance.mark("lobby-first-frame");
          }}
        >
          <LobbyCamera />
          <AdaptiveQuality measure={!fps} forceDecline={forced} />
          <LobbyScene />
          {fps ? <FpsCounter output={fpsRef} /> : null}
        </Canvas>
      </LabelLayerContext.Provider>
      {/* Keeps the names below readable over the lit podiums. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-linear-to-t from-black/90 via-black/70 to-transparent" />
      {/* isolate: the labels' z-index stays inside this layer. */}
      <div
        ref={overlayRef}
        className="pointer-events-none absolute inset-0 isolate"
      />
      {docked ? <LobbyLabelDock /> : null}
      <LoadingOverlay />
      {fps ? <FpsMeter ref={fpsRef} /> : null}
      <LobbyCarList />
    </div>
  );
}
