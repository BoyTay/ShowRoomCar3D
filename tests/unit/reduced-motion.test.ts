import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chooseReducedMotion,
  prefersReducedMotion,
} from "@/lib/reduced-motion";

function browser(device: boolean, storage: Partial<Storage> | null) {
  vi.stubGlobal("matchMedia", () => ({ matches: device }));
  vi.stubGlobal("document", { documentElement: { dataset: {} } });
  if (storage) vi.stubGlobal("localStorage", storage);
  else vi.stubGlobal("localStorage", undefined);
}

function memory(): Partial<Storage> {
  const kept = new Map<string, string>();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  };
}

describe("reduced motion", () => {
  beforeEach(() => browser(false, memory()));
  afterEach(() => vi.unstubAllGlobals());

  it("theo lựa chọn trong Cài đặt và báo cho CSS", () => {
    expect(prefersReducedMotion()).toBe(false);
    chooseReducedMotion(true);
    expect(prefersReducedMotion()).toBe(true);
    expect(document.documentElement.dataset.motion).toBe("less");
    chooseReducedMotion(false);
    expect(prefersReducedMotion()).toBe(false);
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });

  it("thiết bị đã bật thì luôn giảm", () => {
    browser(true, memory());
    expect(prefersReducedMotion()).toBe(true);
  });

  it("không có bộ nhớ thì không lỗi", () => {
    browser(false, null);
    expect(() => chooseReducedMotion(true)).not.toThrow();
    expect(prefersReducedMotion()).toBe(false);
  });
});
