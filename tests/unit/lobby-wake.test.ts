import { describe, expect, it } from "vitest";
import { brandsOf, ofBrand } from "@/lib/lobby/brands";
import { hallMood, toward, wakeAt } from "@/lib/lobby/wake";

describe("wakeAt", () => {
  it("waits for the camera, flashes, then stays on", () => {
    expect(wakeAt(0)).toBe(0);
    expect(wakeAt(0.74)).toBe(0);
    expect(wakeAt(0.87)).toBeCloseTo(0.55);
    expect(wakeAt(1.03)).toBeCloseTo(0.16);
    expect(wakeAt(1.48)).toBe(1);
    expect(wakeAt(Infinity)).toBe(1);
  });
});

describe("toward", () => {
  it("moves by one step and never past the goal", () => {
    expect(toward(0, 1, 0.25)).toBe(0.25);
    expect(toward(0.9, 1, 0.25)).toBe(1);
    expect(toward(0.1, 0, 0.25)).toBe(0);
  });
});

describe("hallMood", () => {
  it("leaves the hall as it is until a car is picked", () => {
    expect(hallMood(0)).toMatchObject({
      rows: 1,
      walls: 0.95,
      inside: 1,
      studio: 0.8,
      picked: 1,
      others: 1,
    });
  });
  it("dims everything but the picked car", () => {
    const m = hallMood(1);
    expect(m.picked).toBeGreaterThan(1);
    for (const v of [m.rows, m.walls, m.inside, m.studio, m.others])
      expect(v).toBeLessThan(0.6);
  });
});

describe("brands", () => {
  const cars = ["Talvik", "Kestralis", "Talvik", ""].map((brandName) => ({
    brandName,
  }));
  it("lists each brand once, in order", () => {
    expect(brandsOf(cars)).toEqual(["Kestralis", "Talvik"]);
  });
  it("lets every car through without a brand", () => {
    expect(cars.filter((c) => ofBrand(c, null))).toHaveLength(4);
    expect(cars.filter((c) => ofBrand(c, "Talvik"))).toHaveLength(2);
  });
});
