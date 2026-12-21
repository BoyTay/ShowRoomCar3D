"use client";

import { Canvas } from "@react-three/fiber";
import { useLobby } from "./lobby-store";

/**
 * The 3D hall. Loaded only through next/dynamic (ssr: false) from LobbyIsland,
 * so nothing of three/R3F reaches the initial bundle of `/`. Empty for now: the
 * scene, cars and controls come in later tasks.
 */
export default function LobbyCanvas() {
  const quality = useLobby((s) => s.quality);
  return (
    <Canvas
      data-testid="lobby-canvas"
      aria-hidden="true"
      frameloop="demand"
      dpr={quality === "high" ? [1, 2] : 1}
      shadows={false}
      style={{ position: "absolute", inset: 0 }}
    >
      {/* Transparent until the scene lands: the CSS poster shows through. */}
    </Canvas>
  );
}
