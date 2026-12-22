import { describe, expect, test } from "vitest";
import { carListName, carTitle } from "@/lib/lobby/label";

const car = { brandName: "Solvane", modelName: "Aria GT", year: 2025 };

describe("carTitle", () => {
  test("joins brand and model", () => {
    expect(carTitle(car)).toBe("Solvane Aria GT");
  });
});

describe("carListName", () => {
  test("title, year and VND price", () => {
    expect(carListName(car, "16.500.000.000 ₫", null)).toBe(
      "Solvane Aria GT 2025, 16.500.000.000 ₫",
    );
  });

  test("adds the status when there is one", () => {
    expect(carListName(car, "16.500.000.000 ₫", "Đã bán")).toBe(
      "Solvane Aria GT 2025, 16.500.000.000 ₫, Đã bán",
    );
  });
});
