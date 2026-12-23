import { afterEach, beforeEach, expect, test, vi } from "vitest";

const saved = new Map<string, string>();

beforeEach(() => {
  vi.resetModules();
  saved.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

test("off until chosen, then remembered", async () => {
  const { chooseSound, soundOn } = await import("@/lib/sound");
  expect(soundOn()).toBe(false);
  chooseSound(true);
  expect(soundOn()).toBe(true);
  expect(saved.get("sound")).toBe("on");
  chooseSound(false);
  expect(soundOn()).toBe(false);
  expect(saved.size).toBe(0);
});

test("without storage the choice lasts the visit", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  });
  const { chooseSound, soundOn } = await import("@/lib/sound");
  expect(soundOn()).toBe(false);
  chooseSound(true);
  expect(soundOn()).toBe(true);
});
