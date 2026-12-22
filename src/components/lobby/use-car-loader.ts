"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { StoreApi } from "zustand/vanilla";
import { planLoads } from "@/lib/lobby/load-plan";
import type { Vec3 } from "@/lib/lobby/types";
import { disposeObject, loadGlb, ModelRegistry } from "./glb-loader";
import { useLobbyStore, type LobbyState } from "./lobby-store";

/** Progress updates reach the store at most this often per car. */
const PROGRESS_THROTTLE_MS = 100;

export type CarLoaderDeps = {
  store: StoreApi<LobbyState>;
  registry: ModelRegistry;
  getCameraPos: () => Vec3;
  invalidate: () => void;
  load?: typeof loadGlb;
  /** Defers allowNeighbours until the browser is idle. Returns a cancel function. */
  whenIdle?: (run: () => void) => () => void;
  now?: () => number;
};

function isAbort(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { name?: unknown }).name === "AbortError"
  );
}

function defaultWhenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run, { timeout: 2000 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 200);
  return () => clearTimeout(id);
}

/**
 * Starts and releases car GLBs as planLoads decides. Plain object (no React)
 * so it can be tested without WebGL: `plan()` runs the planner now, the store
 * subscription re-plans after every change (coalesced to one run per
 * microtask), and `dispose()` aborts every download, frees every model and
 * puts the cars it touched back to idle so a remount starts clean.
 */
export function createCarLoader(deps: CarLoaderDeps) {
  const { store, registry, getCameraPos, invalidate } = deps;
  const load = deps.load ?? loadGlb;
  const whenIdle = deps.whenIdle ?? defaultWhenIdle;
  const now = deps.now ?? (() => performance.now());

  const controllers = new Map<string, AbortController>();
  const touched = new Set<string>();
  let disposed = false;
  let scheduled = false;
  let cancelIdle: (() => void) | null = null;

  const setLoad = (
    slug: string,
    patch: Parameters<LobbyState["setLoad"]>[1],
  ) => {
    touched.add(slug);
    store.getState().setLoad(slug, patch);
  };

  function start(slug: string, auto: boolean) {
    const s = store.getState();
    const car = s.cars.find((c) => c.slug === slug);
    if (!car?.glbUrl || controllers.has(slug)) return;
    if ((s.load[slug]?.status ?? "idle") !== "idle") return;

    const ac = new AbortController();
    controllers.set(slug, ac);
    setLoad(slug, { status: "loading", loaded: 0, total: null, auto });
    let last = -Infinity;
    load(car.glbUrl, {
      signal: ac.signal,
      onProgress(loaded, total) {
        const t = now();
        if (t - last < PROGRESS_THROTTLE_MS) return;
        last = t;
        setLoad(slug, { loaded, total });
      },
    }).then(
      ({ scene, bytes }) => {
        if (disposed || ac.signal.aborted) {
          disposeObject(scene);
          return;
        }
        controllers.delete(slug);
        registry.set(slug, scene);
        setLoad(slug, { status: "ready", loaded: bytes, total: bytes });
        if (auto) store.getState().addAutoBytes(bytes);
        invalidate();
      },
      (err: unknown) => {
        if (controllers.get(slug) === ac) controllers.delete(slug);
        if (disposed || isAbort(err)) return;
        setLoad(slug, { status: "error" });
        invalidate();
      },
    );
  }

  function release(slug: string) {
    const ac = controllers.get(slug);
    if (ac) {
      controllers.delete(slug);
      ac.abort();
    }
    registry.release(slug);
    setLoad(slug, { status: "idle", loaded: 0, total: null });
    invalidate();
  }

  function checkReady() {
    const s = store.getState();
    if (s.ready) return;
    const focused = s.cars[s.focusedIndex];
    if (!focused) return;
    const status = s.load[focused.slug]?.status ?? "idle";
    if (focused.glbUrl && status !== "ready" && status !== "error") return;
    s.markReady();
    cancelIdle = whenIdle(() => {
      cancelIdle = null;
      if (!disposed) store.getState().allowNeighbours();
    });
  }

  function plan() {
    if (disposed) return;
    const s = store.getState();
    const { start: starts, release: releases } = planLoads({
      cars: s.cars,
      focusedSlug: s.cars[s.focusedIndex]?.slug ?? null,
      selectedSlug: s.selectedSlug,
      cameraPos: getCameraPos(),
      load: s.load,
      quality: s.quality,
      autoBytes: s.autoBytes,
      neighboursAllowed: s.neighboursAllowed,
    });
    for (const slug of releases) release(slug);
    for (const { slug, auto } of starts) start(slug, auto);
    checkReady();
  }

  function schedule() {
    if (scheduled || disposed) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      plan();
    });
  }

  const unsubscribe = store.subscribe(schedule);

  function dispose() {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    cancelIdle?.();
    for (const ac of controllers.values()) ac.abort();
    controllers.clear();
    registry.releaseAll();
    const { setLoad: set } = store.getState();
    for (const slug of touched)
      set(slug, { status: "idle", loaded: 0, total: null });
  }

  return { plan, schedule, dispose };
}

/** The part of camera-controls' event API the loader needs. */
export type RestEvents = {
  addEventListener(type: "rest" | "sleep", listener: () => void): void;
  removeEventListener(type: "rest" | "sleep", listener: () => void): void;
};

/**
 * Calls onRest whenever CameraControls settle. A transition ends in `rest`;
 * a jump (reduced motion, Esc without a flight) never rests and only goes to
 * `sleep`, so both are heard. Returns the unsubscribe function.
 */
export function onCameraRest(
  controls: RestEvents,
  onRest: () => void,
): () => void {
  const listener = () => onRest();
  controls.addEventListener("rest", listener);
  controls.addEventListener("sleep", listener);
  return () => {
    controls.removeEventListener("rest", listener);
    controls.removeEventListener("sleep", listener);
  };
}

/**
 * Loads the lobby's car models on demand (runs inside the Canvas). Returns the
 * registry that holds the parsed scenes for CarSlot to show.
 */
export function useCarLoader(): ModelRegistry {
  const store = useLobbyStore();
  const get = useThree((s) => s.get);
  const [registry] = useState(() => new ModelRegistry());
  const loaderRef = useRef<ReturnType<typeof createCarLoader> | null>(null);

  useEffect(() => {
    const loader = createCarLoader({
      store,
      registry,
      getCameraPos: () => get().camera.position.toArray() as Vec3,
      invalidate: () => get().invalidate(),
    });
    loaderRef.current = loader;
    loader.plan();
    return () => {
      loaderRef.current = null;
      loader.dispose();
    };
  }, [store, registry, get]);

  // The default controls are LobbyCamera's CameraControls (makeDefault).
  const controls = useThree((s) => s.controls) as unknown as RestEvents | null;
  useEffect(() => {
    if (!controls) return;
    return onCameraRest(controls, () => loaderRef.current?.schedule());
  }, [controls]);

  return registry;
}
