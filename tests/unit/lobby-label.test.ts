import { describe, expect, test } from "vitest";
import { carTitle } from "@/lib/lobby/label";

const car = { brandName: "Solvane", modelName: "Aria GT", year: 2025 };

describe("carTitle", () => {
  test("joins brand and model", () => {
    expect(carTitle(car)).toBe("Solvane Aria GT");
  });
});
