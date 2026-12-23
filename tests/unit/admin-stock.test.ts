import { describe, expect, it } from "vitest";
import {
  filterStock,
  type HallPlaces,
  moveInHall,
  type StockCar,
  undoMove,
} from "@/lib/admin/stock";

const car = (id: string, rest: Partial<StockCar> = {}): StockCar => ({
  id,
  name: `Merovic ${id}`,
  year: 2025,
  price: 1,
  status: "available",
  condition: "new",
  published: true,
  cover: "/media/a.webp",
  hasModel: true,
  spot: null,
  likes: 0,
  ...rest,
});

describe("filterStock", () => {
  const cars = [
    car("a", { price: 3 }),
    car("b", { price: 1, published: false, cover: null }),
    car("c", { price: 2, hasModel: false, year: 2024 }),
  ];
  const ids = (q: string, tab: "all" | "off" | "missing", sort = "new") =>
    filterStock(cars, { q, tab, sort: sort as "new" }).cars.map((c) => c.id);

  it("counts every tab for the words typed", () => {
    expect(filterStock(cars, { q: "", tab: "on", sort: "new" }).counts).toEqual(
      { all: 3, on: 2, off: 1, missing: 2 },
    );
    expect(
      filterStock(cars, { q: " MEROVIC C 2024 ", tab: "all", sort: "new" })
        .counts,
    ).toEqual({ all: 1, on: 1, off: 0, missing: 1 });
  });

  it("filters and sorts", () => {
    expect(ids("", "missing")).toEqual(["b", "c"]);
    expect(ids("", "off")).toEqual(["b"]);
    expect(ids("", "all", "up")).toEqual(["b", "c", "a"]);
    expect(ids("", "all", "down")).toEqual(["a", "c", "b"]);
    expect(ids("solvane", "all")).toEqual([]);
  });
});

describe("moves in the hall", () => {
  const hall: HallPlaces = { T1: "a", T4: "b" };

  it.each([
    ["onto a free place", { spot: "T5", carId: "a" }, { T5: "a", T4: "b" }],
    ["trading places", { spot: "T4", carId: "a" }, { T1: "b", T4: "a" }],
    ["a newcomer", { spot: "T4", carId: "c" }, { T1: "a", T4: "c" }],
    ["newcomer, free", { spot: "L1", carId: "c" }, { ...hall, L1: "c" }],
    ["emptying", { spot: "T1", carId: null }, { T4: "b" }],
  ] as const)("%s, and back", (_, move, after) => {
    const next = moveInHall(hall, move);
    expect(next).toEqual(after);
    expect(moveInHall(next, undoMove(hall, move))).toEqual(hall);
  });
});
