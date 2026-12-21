import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createLobbyStore,
  MODE_STORAGE_KEY,
} from "@/components/lobby/lobby-store";
import type { LobbyCar } from "@/lib/lobby/types";

const car = (slug: string): LobbyCar => ({
  id: slug,
  slug,
  brandName: "B",
  modelName: "M",
  year: 2025,
  priceVnd: 1,
  status: "available",
  thumbnailUrl: null,
  glbUrl: null,
  specs: { horsepower: null, accel0100: null, topSpeedKmh: null },
  slot: { x: 0, y: 0, z: 0, rotY: 0, scale: 1 },
});

const init = (cars: LobbyCar[]) =>
  createLobbyStore({
    cars,
    mode: "3d",
    modeReason: "default",
    quality: "high",
    currency: "VND",
    rates: {},
    favoriteIds: [],
  });

function stubStorage() {
  const setItem = vi.fn();
  vi.stubGlobal("localStorage", { setItem, getItem: vi.fn() });
  return setItem;
}

afterEach(() => vi.unstubAllGlobals());

describe("createLobbyStore", () => {
  test("focuses the middle car", () => {
    expect(
      init(["a", "b", "c", "d", "e"].map(car)).getState().focusedIndex,
    ).toBe(2);
    expect(init(["a", "b"].map(car)).getState().focusedIndex).toBe(1);
    expect(init([]).getState().focusedIndex).toBe(0);
  });

  test("setFavorite adds once and removes", () => {
    const store = init([car("a")]);
    store.getState().setFavorite("a", true);
    store.getState().setFavorite("a", true);
    expect(store.getState().favoriteIds).toEqual(["a"]);
    store.getState().setFavorite("a", false);
    expect(store.getState().favoriteIds).toEqual([]);
  });

  test("remembers the mode only when the visitor picked it", () => {
    const setItem = stubStorage();
    const store = init([car("a")]);
    store.getState().setMode("2d", "fps");
    expect(setItem).not.toHaveBeenCalled();
    expect(store.getState()).toMatchObject({ mode: "2d", modeReason: "fps" });
    store.getState().setMode("3d", "user");
    expect(setItem).toHaveBeenCalledWith(MODE_STORAGE_KEY, "3d");
    expect(store.getState()).toMatchObject({ mode: "3d", modeReason: "user" });
  });

  test("a blocked storage does not stop the switch", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("blocked");
      },
    });
    const store = init([car("a")]);
    store.getState().setMode("2d", "user");
    expect(store.getState().mode).toBe("2d");
  });

  test("setLoad merges into an idle state", () => {
    const store = init([car("a")]);
    store.getState().setLoad("a", { status: "loading", loaded: 10 });
    expect(store.getState().load.a).toEqual({
      status: "loading",
      loaded: 10,
      total: null,
      auto: false,
    });
    store.getState().setLoad("a", { total: 100 });
    expect(store.getState().load.a?.loaded).toBe(10);
    expect(store.getState().load.a?.total).toBe(100);
  });

  test("counters and flags", () => {
    const store = init([car("a")]);
    const s = store.getState();
    s.addAutoBytes(5);
    s.addAutoBytes(7);
    s.allowNeighbours();
    s.markReady();
    s.hover("a");
    s.select("a");
    s.focus(0);
    s.setQuality("low");
    expect(store.getState()).toMatchObject({
      autoBytes: 12,
      neighboursAllowed: true,
      ready: true,
      hoveredSlug: "a",
      selectedSlug: "a",
      focusedIndex: 0,
      quality: "low",
    });
  });
});

describe("camera rig in the store", () => {
  test("flyTo and dolly do nothing until a rig registers", () => {
    const store = init([car("a")]);
    expect(() =>
      store.getState().flyTo({ position: [0, 1, 2], target: [0, 0, 0] }, true),
    ).not.toThrow();
    expect(() => store.getState().dolly(1, false)).not.toThrow();
  });

  test("flyTo and dolly reach the registered rig", () => {
    const store = init([car("a")]);
    const rig = { flyTo: vi.fn(), dolly: vi.fn() };
    store.getState().setCamera(rig);
    const pose = { position: [1, 2, 3], target: [0, 0, 0] } as const;
    store.getState().flyTo({ position: [1, 2, 3], target: [0, 0, 0] }, false);
    store.getState().dolly(-1.5, true);
    expect(rig.flyTo).toHaveBeenCalledWith(
      { position: [...pose.position], target: [...pose.target] },
      false,
    );
    expect(rig.dolly).toHaveBeenCalledWith(-1.5, true);

    store.getState().setCamera(null);
    store.getState().flyTo({ position: [1, 2, 3], target: [0, 0, 0] }, false);
    expect(rig.flyTo).toHaveBeenCalledTimes(1);
  });

  test("cameraMoving starts false and follows setCameraMoving", () => {
    const store = init([car("a")]);
    expect(store.getState().cameraMoving).toBe(false);
    store.getState().setCameraMoving(true);
    expect(store.getState().cameraMoving).toBe(true);
  });
});

describe("setPricing", () => {
  test("replaces the display currency and rates", () => {
    const store = init(["a"].map(car));
    store.getState().setPricing("USD", { USD: 0.00004 });
    expect(store.getState().currency).toBe("USD");
    expect(store.getState().rates).toEqual({ USD: 0.00004 });
  });
});
