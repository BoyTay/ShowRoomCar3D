import { afterEach, describe, expect, test, vi } from "vitest";
import {
  createLobbyStore,
  MODE_STORAGE_KEY,
} from "@/components/lobby/lobby-store";
import { slotOf, type SpotId } from "@/lib/lobby/spots";
import type { LobbyCar } from "@/lib/lobby/types";

const car = (slug: string, spot: SpotId = "T7"): LobbyCar => ({
  id: slug,
  slug,
  brandName: "B",
  modelName: "M",
  year: 2025,
  priceVnd: 1,
  status: "available",
  thumbnailUrl: null,
  glbUrl: null,
  electric: false,
  paints: [],
  specs: { horsepower: null, accel0100: null, topSpeedKmh: null },
  spot,
  slot: slotOf(spot),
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
  test("focuses the car on the most visible place", () => {
    expect(
      init([car("a", "T4"), car("b", "L4"), car("c", "T1")]).getState()
        .focusedIndex,
    ).toBe(2);
    expect(init([]).getState().focusedIndex).toBe(0);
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
  test("without a rig the hall will start where one went", () => {
    const store = init([car("a")]);
    expect(store.getState().view).toEqual({ floor: 1 });
    store.getState().go({ floor: 2 }, true);
    expect(store.getState().view).toEqual({ floor: 2 });
  });

  test("go reaches the registered rig", () => {
    const store = init([car("a")]);
    const rig = {
      go: vi.fn(),
      turn: vi.fn(),
      zoom: vi.fn(),
      sees: vi.fn(),
      follow: vi.fn(),
    };
    store.getState().setCamera(rig);
    store.getState().go({ car: "L4", open: true }, false);
    expect(rig.go).toHaveBeenCalledWith({ car: "L4", open: true }, false);

    store.getState().setCamera(null);
    store.getState().go({ floor: 1 }, true);
    expect(rig.go).toHaveBeenCalledTimes(1);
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
    const store = init(["a"].map((slug) => car(slug)));
    store.getState().setPricing("USD", { USD: 0.00004 });
    expect(store.getState().currency).toBe("USD");
    expect(store.getState().rates).toEqual({ USD: 0.00004 });
  });
});
