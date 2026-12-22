import { describe, expect, it } from "vitest";
import {
  colorsFor,
  defaultSelection,
  groupOptions,
  optionsTotal,
  type RoomOption,
} from "@/lib/configurator/options";

const option = (
  id: string,
  type: RoomOption["type"],
  priceDelta: number,
  hex: string | null,
  isDefault = false,
): RoomOption => ({
  id,
  type,
  materialKey:
    type === "paint"
      ? "body_paint"
      : type === "wheel"
        ? "wheel_rim"
        : "interior_main",
  name: id,
  priceDelta,
  hex,
  isDefault,
});

const options = [
  option("black", "paint", 150, "#0B0B0D"),
  option("red", "paint", 0, "#B3121B", true),
  option("steel", "wheel", 0, "#9A9DA1"),
  option("carbon", "wheel", 650, "#2B2B2B"),
  option("tan", "interior", 180, "#8A5A2B", true),
];
const ALL = ["body_paint", "wheel_rim", "interior_main", "glass"];

describe("groupOptions", () => {
  it("lists paint, wheel, interior in that order", () => {
    expect(groupOptions(options, ALL).map((g) => g.type)).toEqual([
      "paint",
      "wheel",
      "interior",
    ]);
  });

  it("leaves out a group whose material the model lacks", () => {
    const groups = groupOptions(options, ["body_paint", "wheel_rim"]);
    expect(groups.map((g) => g.type)).toEqual(["paint", "wheel"]);
  });

  it("is empty for a model without options", () => {
    expect(groupOptions([], ALL)).toEqual([]);
  });
});

describe("defaultSelection", () => {
  it("takes the default of each type, else the first one", () => {
    expect(defaultSelection(options)).toEqual({
      paint: "red",
      wheel: "steel",
      interior: "tan",
    });
  });

  it("selects nothing when there is nothing", () => {
    expect(defaultSelection([])).toEqual({});
  });
});

describe("optionsTotal", () => {
  it("adds the chosen options up", () => {
    const groups = groupOptions(options, ALL);
    expect(
      optionsTotal(groups, {
        paint: "black",
        wheel: "carbon",
        interior: "tan",
      }),
    ).toBe(980);
  });

  it("does not charge for a group the visitor cannot see", () => {
    const groups = groupOptions(options, ["body_paint"]);
    expect(optionsTotal(groups, defaultSelection(options))).toBe(0);
  });
});

describe("colorsFor", () => {
  it("maps each material to the chosen colour, null for the model's own", () => {
    const own = option("own", "paint", 0, null);
    const groups = groupOptions([own, ...options], ALL);
    expect(colorsFor(groups, { paint: "own", wheel: "carbon" })).toEqual({
      body_paint: null,
      wheel_rim: "#2B2B2B",
      interior_main: null,
    });
  });
});
