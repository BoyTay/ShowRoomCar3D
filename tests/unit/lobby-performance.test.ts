import { afterEach, describe, expect, test, vi } from "vitest";
import {
  applyContextLost,
  applyPerformanceFallback,
} from "@/components/lobby/performance";
import {
  createLobbyStore,
  MODE_STORAGE_KEY,
} from "@/components/lobby/lobby-store";
import type { Quality } from "@/lib/lobby/types";

const init = (quality: Quality) =>
  createLobbyStore({
    cars: [],
    mode: "3d",
    modeReason: "default",
    quality,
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

describe("applyPerformanceFallback", () => {
  test("high quality drops to low and stays in 3D", () => {
    const setItem = stubStorage();
    const store = init("high");
    applyPerformanceFallback(store);
    expect(store.getState()).toMatchObject({
      quality: "low",
      // The cars already in the hall stay.
      carQuality: "high",
      mode: "3d",
      modeReason: "default",
    });
    expect(setItem).not.toHaveBeenCalled();
  });

  test("low quality drops to 2D, reason fps, and is not remembered", () => {
    const setItem = stubStorage();
    const store = init("low");
    applyPerformanceFallback(store);
    expect(store.getState()).toMatchObject({ mode: "2d", modeReason: "fps" });
    expect(setItem).not.toHaveBeenCalled();
  });
});

describe("fallbacks outside 3D", () => {
  test("a fallback while already in 2D changes nothing", () => {
    const store = init("high");
    store.getState().setMode("2d", "user");
    applyPerformanceFallback(store);
    applyContextLost(store);
    expect(store.getState()).toMatchObject({
      mode: "2d",
      modeReason: "user",
      quality: "high",
    });
  });
});

describe("context loss and retry", () => {
  test("applyContextLost leaves 3D with its own reason, not remembered", () => {
    const setItem = stubStorage();
    const store = init("high");
    applyContextLost(store);
    expect(store.getState()).toMatchObject({
      mode: "2d",
      modeReason: "context-lost",
    });
    expect(setItem).not.toHaveBeenCalled();
  });

  test("context-lost goes to 2D without touching storage", () => {
    const setItem = stubStorage();
    const store = init("high");
    store.getState().setMode("2d", "context-lost");
    expect(store.getState()).toMatchObject({
      mode: "2d",
      modeReason: "context-lost",
    });
    expect(setItem).not.toHaveBeenCalled();
  });

  test("retry after an fps fallback comes back in low quality", () => {
    const setItem = stubStorage();
    const store = init("low");
    store.getState().setQuality("high");
    store.getState().setMode("2d", "fps");
    store.getState().retry3d();
    expect(store.getState()).toMatchObject({
      mode: "3d",
      quality: "low",
      carQuality: "low",
    });
    expect(setItem).not.toHaveBeenCalledWith(
      MODE_STORAGE_KEY,
      expect.anything(),
    );
  });

  test("retry after a lost context keeps the quality and is not remembered", () => {
    const setItem = stubStorage();
    const store = init("high");
    store.getState().setMode("2d", "context-lost");
    store.getState().retry3d();
    expect(store.getState()).toMatchObject({ mode: "3d", quality: "high" });
    expect(setItem).not.toHaveBeenCalled();
  });
});
