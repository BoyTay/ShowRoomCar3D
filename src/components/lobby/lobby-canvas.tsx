"use client";

import { Canvas } from "@react-three/fiber";
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import { lobbyOverviewPose } from "@/lib/lobby/camera";
import { gate } from "@/lib/lobby/gate";
import type { Quality } from "@/lib/lobby/types";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";
import { CanvasGuard } from "./canvas-guard";
import { Facade } from "./facade/facade";
import { FpsCounter, FpsMeter } from "./fps-meter";
import { memoizeRetrying } from "./glb-loader";
import { useLobby } from "./lobby-store";
import { RegistryContext } from "./registry";
import { useCarLoader } from "./use-car-loader";

const loadHall = memoizeRetrying(() => import("./hall"));
/** Made anew for every Canvas: React.lazy remembers a failed import for good. */
const newHall = () => ({
  Scene: lazy(() => loadHall().then((m) => ({ default: m.HallScene }))),
  Overlay: lazy(() => loadHall().then((m) => ({ default: m.HallOverlay }))),
});

function hasFlag(name: string, value: string): boolean {
  try {
    return new URLSearchParams(location.search).get(name) === value;
  } catch {
    return false;
  }
}

/** Pixels per CSS pixel for the building, at most and at least. */
const FACADE_RATIO: Record<Quality, number> = { high: 1.6, low: 1.5 };
const LEAST_RATIO = 0.8;

/** Loads the cars' models for the building and the hall alike. */
function Cars({ children }: { children: ReactNode }) {
  const registry = useCarLoader();
  return (
    <RegistryContext.Provider value={registry}>
      {children}
    </RegistryContext.Provider>
  );
}

/** True while any of the element is on screen. */
function useOnScreen() {
  const ref = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry?.isIntersecting ?? true),
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, onScreen] as const;
}

/**
 * The 3D part of `/`: the building outside, then the hall. Loaded only through
 * next/dynamic (ssr: false) from LobbyIsland, so nothing of three/R3F reaches
 * the initial bundle.
 */
export default function LobbyCanvas() {
  const quality = useLobby((s) => s.quality);
  const cars = useLobby((s) => s.cars);
  const ready = useLobby((s) => s.ready);
  const inside = useStore(gate, (s) => s.phase === "inside");
  const drawn = useStore(gate, (s) => s.drawn);
  const reduced = usePrefersReducedMotion();
  const [root, onScreen] = useOnScreen();
  // The hall's camera starts at the overview; LobbyCamera takes over.
  const overview = useMemo(
    () => lobbyOverviewPose(cars.map((c) => c.slot)),
    [cars],
  );
  // ssr: false, so location exists on the first render.
  const [fps] = useState(() => hasFlag("debug", "fps"));
  // Test-only opt-in: plays a steady FPS decline (see CanvasGuard).
  const [forced] = useState(() => hasFlag("adapt", "force-decline"));
  const [Hall] = useState(newHall);
  const fpsRef = useRef<HTMLOutputElement>(null);
  // The drei <Html> labels portal into this layer laid over the canvas.
  const overlay = useRef<HTMLDivElement>(null);
  // Changes only if this component mounts again (lets tests spot a remount).
  const [canvasId] = useState(() => Math.random().toString(36).slice(2));

  // The building moves all the time, so it gives up pixels, then movement.
  const [scale, setScale] = useState(1);
  const [tooSlow, setTooSlow] = useState(false);
  const still = reduced || tooSlow;
  const ratio = Math.max(
    LEAST_RATIO,
    Math.min(devicePixelRatio, FACADE_RATIO[quality]) * scale,
  );

  useEffect(() => {
    if (ready) performance.mark("lobby-ready");
  }, [ready]);

  // The hall's own code comes once the building stands.
  useEffect(() => {
    if (drawn) void loadHall().catch(() => {});
  }, [drawn]);
  useEffect(() => () => gate.getState().setDrawn(false), []);

  const moving = !inside && !still && onScreen;
  return (
    <div
      ref={root}
      className="absolute inset-0"
      data-lobby-ready={ready ? "true" : "false"}
      data-quality={quality}
    >
      <Canvas
        data-testid="lobby-canvas"
        data-canvas-id={canvasId}
        aria-hidden="true"
        className="hall-canvas"
        frameloop={fps || moving ? "always" : "demand"}
        dpr={inside ? (quality === "high" ? [1, 2] : 1) : ratio}
        shadows={false}
        camera={{ fov: 40, position: overview.position }}
        // Outside, a finger on the picture scrolls the page.
        style={{
          position: "absolute",
          inset: 0,
          touchAction: inside ? "none" : "pan-y",
        }}
        onCreated={({ camera }) => {
          camera.lookAt(...overview.target);
          performance.mark("lobby-first-frame");
        }}
      >
        <CanvasGuard forceDecline={forced} />
        <Cars>
          {inside ? (
            <Suspense fallback={null}>
              <Hall.Scene overlay={overlay} measure={!fps && !forced} />
            </Suspense>
          ) : (
            <Facade
              measure={!fps && !forced}
              still={still}
              onSlow={() => {
                if (ratio <= LEAST_RATIO) return false;
                setScale((s) => s * 0.8);
                return true;
              }}
              onStill={() => setTooSlow(true)}
            />
          )}
        </Cars>
        {fps ? <FpsCounter output={fpsRef} /> : null}
      </Canvas>
      {inside ? (
        <Suspense fallback={null}>
          <Hall.Overlay overlay={overlay} />
        </Suspense>
      ) : null}
      {fps ? <FpsMeter ref={fpsRef} /> : null}
    </div>
  );
}
