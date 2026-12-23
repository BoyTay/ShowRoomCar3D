"use client";

import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { gate } from "@/lib/lobby/gate";
import type { Quality } from "@/lib/lobby/types";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";
import { releaseLater } from "../three/release-later";
import { CanvasGuard } from "./canvas-guard";
import { CarDots } from "./car-dots";
import { CarLabel } from "./car-label";
import { Facade } from "./facade/facade";
import { FpsCounter, FpsMeter } from "./fps-meter";
import { LoadingOverlay } from "./loading-overlay";
import { useLobby } from "./lobby-store";
import { RegistryContext } from "./registry";
import { useCarLoader } from "./use-car-loader";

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

/** Loads the cars' models. */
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
 * The 3D part of `/`: the showroom from outside, then its hall. Loaded only through
 * next/dynamic (ssr: false) from LobbyIsland, so nothing of three/R3F reaches
 * the initial bundle.
 */
export default function LobbyCanvas() {
  const quality = useLobby((s) => s.quality);
  const ready = useLobby((s) => s.ready);
  const inside = useStore(gate, (s) => s.phase === "inside");
  const reduced = usePrefersReducedMotion();
  const [root, onScreen] = useOnScreen();
  // ssr: false, so location exists on the first render.
  const [fps] = useState(() => hasFlag("debug", "fps"));
  // Test-only opt-in: plays a steady FPS decline (see CanvasGuard).
  const [forced] = useState(() => hasFlag("adapt", "force-decline"));
  const fpsRef = useRef<HTMLOutputElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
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

  useEffect(() => () => gate.getState().setDrawn(false), []);

  const moving = !still && onScreen;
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
        dpr={ratio}
        shadows={false}
        // A finger that moves up or down scrolls the page.
        style={{
          position: "absolute",
          inset: 0,
          touchAction: "pan-y",
        }}
        onCreated={(state) => {
          performance.mark("lobby-first-frame");
          releaseLater(state);
        }}
      >
        <CanvasGuard forceDecline={forced} />
        <Cars>
          <Facade
            measure={!fps && !forced}
            still={still}
            labelRef={label}
            dotsRef={dots}
            onSlow={() => {
              if (ratio <= LEAST_RATIO) return false;
              setScale((s) => s * 0.8);
              return true;
            }}
            onStill={() => setTooSlow(true)}
          />
        </Cars>
        {fps ? <FpsCounter output={fpsRef} /> : null}
      </Canvas>
      {inside ? (
        <>
          {/* Keeps the names below readable over the lit floor. */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-linear-to-t from-black/85 via-black/55 to-transparent" />
          <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
            <CarDots ref={dots} />
            <CarLabel ref={label} />
          </div>
          <LoadingOverlay />
        </>
      ) : null}
      {fps ? <FpsMeter ref={fpsRef} /> : null}
    </div>
  );
}
