import { Group, type Object3D } from "three";
import { describe, expect, it, vi } from "vitest";
import { ModelRegistry, type loadGlb } from "@/components/lobby/glb-loader";
import { createLobbyStore } from "@/components/lobby/lobby-store";
import {
  createCarLoader,
  onCameraRest,
} from "@/components/lobby/use-car-loader";
import type { LobbyCar } from "@/lib/lobby/types";

const car = (slug: string, x: number, glb: boolean): LobbyCar => ({
  id: slug,
  slug,
  brandName: "B",
  modelName: "M",
  year: 2025,
  priceVnd: 1,
  status: "available",
  thumbnailUrl: null,
  glbUrl: glb ? `https://assets.test/${slug}.glb` : null,
  specs: { horsepower: null, accel0100: null, topSpeedKmh: null },
  slot: { x, y: 0, z: 0, rotY: 0, scale: 1 },
});

type Pending = {
  url: string;
  signal: AbortSignal | undefined;
  onProgress: ((loaded: number, total: number | null) => void) | undefined;
  resolve(v: { scene: Object3D; bytes: number }): void;
  reject(e: unknown): void;
};

function setup(cars: LobbyCar[]) {
  const store = createLobbyStore({
    cars,
    mode: "3d",
    modeReason: "default",
    quality: "high",
    currency: "VND",
    rates: {},
    favoriteIds: [],
  });
  const registry = new ModelRegistry();
  const pending: Pending[] = [];
  const load = vi.fn(
    (url: string, opts: Parameters<typeof loadGlb>[1] = {}) =>
      new Promise<{ scene: Object3D; bytes: number }>((resolve, reject) => {
        pending.push({
          url,
          signal: opts.signal,
          onProgress: opts.onProgress,
          resolve,
          reject,
        });
        opts.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      }),
  ) as unknown as typeof loadGlb;
  const idle: (() => void)[] = [];
  const invalidate = vi.fn();
  let clock = 0;
  const loader = createCarLoader({
    store,
    registry,
    // Far from every car, so only the focused car is planned.
    getCameraPos: () => [0, 7, 500],
    invalidate,
    load,
    whenIdle: (run) => {
      idle.push(run);
      return () => {};
    },
    now: () => clock,
  });
  return {
    store,
    registry,
    pending,
    load,
    idle,
    invalidate,
    loader,
    tick: (ms: number) => (clock += ms),
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("createCarLoader", () => {
  it("marks the lobby ready at once when the focused car has no GLB", () => {
    const t = setup([car("a", -6, false), car("b", 0, false)]);
    t.loader.plan();
    expect(t.store.getState().ready).toBe(true);
    expect(t.load).not.toHaveBeenCalled();
    expect(t.store.getState().neighboursAllowed).toBe(false);
    t.idle.forEach((run) => run());
    expect(t.store.getState().neighboursAllowed).toBe(true);
    t.loader.dispose();
  });

  it("loads the focused car, stores the scene and counts its auto bytes", async () => {
    const t = setup([car("a", -6, false), car("b", 0, true)]);
    t.loader.plan();
    expect(t.store.getState().load.b?.status).toBe("loading");
    expect(t.store.getState().ready).toBe(false);
    const scene = new Group();
    t.pending[0]!.resolve({ scene, bytes: 1234 });
    await flush();
    const s = t.store.getState();
    expect(s.load.b).toMatchObject({ status: "ready", loaded: 1234 });
    expect(s.autoBytes).toBe(1234);
    expect(s.ready).toBe(true);
    expect(t.registry.get("b")).toBe(scene);
    expect(t.invalidate).toHaveBeenCalled();
    t.loader.dispose();
  });

  it("throttles progress updates to one per 100 ms", () => {
    const t = setup([car("a", -6, false), car("b", 0, true)]);
    t.loader.plan();
    const { onProgress } = t.pending[0]!;
    onProgress!(10, 100);
    t.tick(50);
    onProgress!(20, 100);
    expect(t.store.getState().load.b?.loaded).toBe(10);
    t.tick(60);
    onProgress!(30, 100);
    expect(t.store.getState().load.b).toMatchObject({
      loaded: 30,
      total: 100,
    });
    t.loader.dispose();
  });

  it("marks a failed car as error and still makes the lobby ready", async () => {
    const t = setup([car("a", -6, false), car("b", 0, true)]);
    t.loader.plan();
    t.pending[0]!.reject(new Error("glb_http_404"));
    await flush();
    expect(t.store.getState().load.b?.status).toBe("error");
    expect(t.store.getState().ready).toBe(true);
    t.loader.dispose();
  });

  it("dispose aborts downloads, frees models and resets touched cars to idle", async () => {
    const t = setup([car("a", -6, false), car("b", 0, true)]);
    t.loader.plan();
    const signal = t.pending[0]!.signal!;
    t.loader.dispose();
    expect(signal.aborted).toBe(true);
    await flush();
    expect(t.store.getState().load.b?.status).toBe("idle");
    expect(t.registry.get("b")).toBeUndefined();
  });

  it("re-plans after a store change, once per microtask", async () => {
    const t = setup([car("a", -6, true), car("b", 0, false)]);
    t.loader.plan();
    expect(t.load).not.toHaveBeenCalled();
    t.store.getState().select("a");
    t.store.getState().hover("a");
    await flush();
    expect(t.load).toHaveBeenCalledTimes(1);
    expect(t.store.getState().load.a).toMatchObject({
      status: "loading",
      auto: false,
    });
    t.loader.dispose();
  });
});

describe("onCameraRest", () => {
  it("calls back on rest and sleep, and stops after unsubscribe", () => {
    const target = new EventTarget();
    const controls = {
      addEventListener: (type: string, fn: () => void) =>
        target.addEventListener(type, fn),
      removeEventListener: (type: string, fn: () => void) =>
        target.removeEventListener(type, fn),
    };
    const onRest = vi.fn();
    const off = onCameraRest(controls, onRest);

    target.dispatchEvent(new Event("update"));
    expect(onRest).not.toHaveBeenCalled();
    target.dispatchEvent(new Event("rest"));
    // A jump without a transition never rests; it only goes to sleep.
    target.dispatchEvent(new Event("sleep"));
    expect(onRest).toHaveBeenCalledTimes(2);

    off();
    target.dispatchEvent(new Event("rest"));
    expect(onRest).toHaveBeenCalledTimes(2);
  });
});
