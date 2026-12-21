"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { lobbyOverviewPose } from "@/lib/lobby/camera";
import { FpsCounter, FpsMeter } from "./fps-meter";
import { LoadingOverlay } from "./loading-overlay";
import { LobbyCamera } from "./lobby-camera";
import { LobbyScene } from "./lobby-scene";
import { useLobby } from "./lobby-store";

function debugFps(): boolean {
  try {
    return new URLSearchParams(location.search).get("debug") === "fps";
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
  const load = useLobby((s) => s.load);
  // The camera starts at the overview; LobbyCamera's CameraControls take over.
  const overview = useMemo(
    () => lobbyOverviewPose(cars.map((c) => c.slot)),
    [cars],
  );
  // ssr: false, so location exists on the first render.
  const [fps] = useState(debugFps);
  const fpsRef = useRef<HTMLOutputElement>(null);
  // Task 8 portals the drei <Html> labels into this layer.
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ready) performance.mark("lobby-ready");
  }, [ready]);

  return (
    <div
      className="absolute inset-0"
      data-lobby-ready={ready ? "true" : "false"}
    >
      <Canvas
        data-testid="lobby-canvas"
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
        <LobbyScene />
        {fps ? <FpsCounter output={fpsRef} /> : null}
      </Canvas>
      <div ref={overlayRef} className="pointer-events-none absolute inset-0" />
      <LoadingOverlay />
      {fps ? <FpsMeter ref={fpsRef} /> : null}
      {/* Test hooks; Task 8 turns these into the DOM list of cars. */}
      {cars.map((car) => (
        <span
          key={car.slug}
          hidden
          data-testid={`lobby-car-${car.slug}`}
          data-load={load[car.slug]?.status ?? "idle"}
          data-slot-x={car.slot.x}
        />
      ))}
    </div>
  );
}
