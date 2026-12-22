import { describe, expect, it } from "vitest";
import { onPerformanceFallback, pickInitialMode } from "@/lib/lobby/mode";
import type { ModeInput } from "@/lib/lobby/mode";

const base: ModeInput = {
  webgl2: true,
  saved: null,
  saveData: false,
  coarsePointer: false,
  viewportWidth: 1280,
};

describe("pickInitialMode", () => {
  it("falls back to 2d without WebGL2 even if 3d was saved", () => {
    expect(
      pickInitialMode({ ...base, webgl2: false, saved: "3d" }),
    ).toMatchObject({
      mode: "2d",
      reason: "no-webgl2",
    });
  });

  it("respects a saved 2d choice", () => {
    expect(pickInitialMode({ ...base, saved: "2d" })).toMatchObject({
      mode: "2d",
      reason: "saved",
    });
  });

  it("respects a saved 3d choice even on a weak device", () => {
    expect(
      pickInitialMode({ ...base, saved: "3d", deviceMemory: 1 }),
    ).toMatchObject({
      mode: "3d",
      reason: "saved",
    });
  });

  it("picks 2d for save-data, low memory or few cores", () => {
    for (const patch of [
      { saveData: true },
      { deviceMemory: 2 },
      { cores: 2 },
    ]) {
      expect(pickInitialMode({ ...base, ...patch })).toMatchObject({
        mode: "2d",
        reason: "weak-device",
      });
    }
  });

  it("does not treat unknown memory or cores as weak", () => {
    expect(
      pickInitialMode({ ...base, deviceMemory: undefined, cores: undefined }),
    ).toMatchObject({ mode: "3d", reason: "default" });
  });

  it("defaults to 3d high on desktop", () => {
    expect(pickInitialMode(base)).toEqual({
      mode: "3d",
      quality: "high",
      reason: "default",
    });
  });

  it("uses low quality for coarse pointers and narrow viewports", () => {
    expect(pickInitialMode({ ...base, coarsePointer: true }).quality).toBe(
      "low",
    );
    expect(pickInitialMode({ ...base, viewportWidth: 767 }).quality).toBe(
      "low",
    );
    expect(pickInitialMode({ ...base, viewportWidth: 768 }).quality).toBe(
      "high",
    );
  });
});

describe("onPerformanceFallback", () => {
  it("steps high to low, then to 2d", () => {
    expect(onPerformanceFallback("high")).toEqual({ quality: "low" });
    expect(onPerformanceFallback("low")).toEqual({ mode: "2d" });
  });
});
