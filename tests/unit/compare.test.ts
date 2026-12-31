import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bestOf, compareHref, parseCompare } from "@/lib/compare";

describe("compare address", () => {
  it("keeps at most three different slugs, in order", () => {
    expect(parseCompare(undefined)).toEqual([]);
    expect(parseCompare("a-1")).toEqual(["a-1"]);
    expect(parseCompare(["b", "a", "b", "c", "d"])).toEqual(["b", "a", "c"]);
  });

  it("drops what cannot be a slug", () => {
    expect(parseCompare(["", "../x", "A b", "ok"])).toEqual(["ok"]);
  });

  it("reads back what it writes", () => {
    expect(compareHref([])).toBe("/compare");
    const href = compareHref(["a", "b"]);
    expect(href).toBe("/compare?car=a&car=b");
    const query = new URLSearchParams(href.split("?")[1]);
    expect(parseCompare(query.getAll("car"))).toEqual(["a", "b"]);
  });
});

describe("bestOf", () => {
  it("finds the best, ties included", () => {
    expect(bestOf([500, 700, 700], "high")).toEqual([1, 2]);
    expect(bestOf([3.2, null, 2.9], "low")).toEqual([2]);
  });

  it("has no winner without a contest", () => {
    expect(bestOf([500, null], "high")).toEqual([]);
    expect(bestOf([500, 500], "high")).toEqual([]);
    expect(bestOf([], "low")).toEqual([]);
  });
});

describe("compare selection", () => {
  const car = (slug: string) => ({ slug, name: slug.toUpperCase() });
  const load = () => import("@/lib/compare-selection");
  let kept: Map<string, string>;

  beforeEach(() => {
    vi.resetModules();
    kept = new Map();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
      removeItem: (key: string) => void kept.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("adds up to three cars and takes them out again", async () => {
    const s = await load();
    for (const slug of ["a", "b", "c", "d"]) s.toggleCompared(car(slug));
    expect(s.comparedCars().map((c) => c.slug)).toEqual(["a", "b", "c"]);
    s.toggleCompared(car("b"));
    expect(s.comparedCars().map((c) => c.slug)).toEqual(["a", "c"]);
    s.setCompared([]);
    expect(kept.size).toBe(0);
  });

  it("returns the same array until something changes", async () => {
    const s = await load();
    s.toggleCompared(car("a"));
    expect(s.comparedCars()).toBe(s.comparedCars());
  });

  it("survives broken or strange stored values", async () => {
    const s = await load();
    kept.set("compare", "{oops");
    expect(s.comparedCars()).toEqual([]);
    kept.set("compare", '[null, 3, {"slug":"a"}, {"slug":"b","name":"B"}]');
    expect(s.comparedCars()).toEqual([car("b")]);
  });

  it("works for this visit when nothing can be stored", async () => {
    vi.stubGlobal("localStorage", undefined);
    const s = await load();
    s.toggleCompared(car("a"));
    expect(s.comparedCars()).toEqual([car("a")]);
  });
});
