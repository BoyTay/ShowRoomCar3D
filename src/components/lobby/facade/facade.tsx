"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useContext, useEffect, useMemo, useRef } from "react";
import { useStore } from "zustand";
import { gate } from "@/lib/lobby/gate";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";
import { assignSpots, VEIL_SECONDS, WALK_SECONDS } from "@/lib/lobby/walk";
import { useLobby, useLobbyStore } from "../lobby-store";
import { RegistryContext } from "../registry";
import { createFacade, type Facade as Scene } from "./create-facade";
import { createPace } from "./pace";

/** How long the picture fades when there is no walk to cover the change. */
const CUT_MS = 350;
/** After a pause (another tab, scrolled away) this is not one long frame. */
const LONGEST_FRAME = 0.5;

/**
 * The building the visitor sees first, and the walk into it. Takes over the
 * drawing while it is mounted (a positive frame priority); the hall takes it
 * back afterwards.
 */
export function Facade({
  measure,
  still,
  onSlow,
  onStill,
}: {
  /** Watch the frame rate and make the picture cheaper when it is low. */
  measure: boolean;
  /** Draw only when something changed. */
  still: boolean;
  /** Fewer pixels, please. False: already at the least. */
  onSlow: () => boolean;
  /** Too slow to move at all. */
  onStill: () => void;
}) {
  const store = useLobbyStore();
  const registry = useContext(RegistryContext);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const ratio = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const quality = useLobby((s) => s.quality);
  const cars = useLobby((s) => s.cars);
  const load = useLobby((s) => s.load);
  const phase = useStore(gate, (s) => s.phase);
  const reduced = usePrefersReducedMotion();
  const scene = useRef<Scene | null>(null);
  const pace = useRef(createPace());

  const spots = useMemo(() => {
    const middle = cars[Math.floor(cars.length / 2)]?.slug ?? null;
    return assignSpots(cars, middle);
  }, [cars]);

  useEffect(() => {
    const photo = (spot: number) =>
      cars.find((c) => spots.get(c.slug) === spot)?.thumbnailUrl ?? null;
    const facade = createFacade(gl, quality, [photo(1), photo(2)], invalidate);
    scene.current = facade;
    return () => {
      scene.current = null;
      facade.dispose();
    };
  }, [gl, quality, cars, spots, invalidate]);

  useEffect(() => {
    scene.current?.resize(size.width, size.height, ratio);
    pace.current.restart();
    invalidate();
  }, [size, ratio, quality, cars, spots, gl, invalidate]);

  useEffect(() => {
    for (const [slug, spot] of spots) {
      const ready = load[slug]?.status === "ready";
      const model = ready ? registry?.get(slug) : undefined;
      scene.current?.setCar(slug, model ?? null, spot);
    }
    invalidate();
  }, [load, spots, registry, quality, cars, gl, invalidate]);

  // Without motion the visitor is taken inside with a short fade.
  useEffect(() => {
    if (phase !== "entering") return;
    if (!still) {
      scene.current?.walk();
      return;
    }
    gate.getState().setVeil(true);
    const id = setTimeout(() => gate.getState().arrive(), CUT_MS);
    return () => clearTimeout(id);
  }, [phase, still, quality]);

  // The camera leans with the mouse, outside only.
  useEffect(() => {
    if (reduced || still) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      scene.current?.lean(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      );
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      removeEventListener("pointermove", onMove);
      scene.current?.lean(0, 0);
    };
  }, [reduced, still]);

  useFrame((_, delta) => {
    const facade = scene.current;
    if (!facade) return;
    facade.frame(still ? 0 : Math.min(delta, LONGEST_FRAME));
    const s = gate.getState();
    if (!s.drawn) {
      performance.mark("facade-first-frame");
      s.setDrawn(true);
    }
    if (still) return;
    const walked = facade.walked();
    if (walked !== null) {
      if (walked > VEIL_SECONDS && !s.veil) s.setVeil(true);
      if (walked > WALK_SECONDS) s.arrive();
      return;
    }
    if (!measure) return;
    const verdict = pace.current.frame(delta);
    if (verdict === "hopeless" || (verdict === "slow" && !onSlow())) {
      // Phones and weak graphics keep a still picture of the building.
      if (store.getState().mode === "3d") onStill();
    }
  }, 1);

  return null;
}
