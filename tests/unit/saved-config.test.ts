import { describe, expect, it } from "vitest";
import type { RoomOption } from "@/lib/configurator/options";
import {
  priceWith,
  readSaved,
  savedOptions,
  savedQuery,
  toSaved,
} from "@/lib/configurator/saved";

const option = (
  id: string,
  type: RoomOption["type"],
  priceDelta = 0,
  isDefault = false,
): RoomOption => ({
  id,
  type,
  materialKey: type,
  name: id,
  priceDelta,
  hex: null,
  isDefault,
});
const options = [
  option("red", "paint", 0, true),
  option("black", "paint", 150),
  option("steel", "wheel", 0, true),
  option("tan", "interior", 40, true),
];
const ALL = ["paint", "wheel", "interior"] as const;

describe("a saved configuration", () => {
  it("comes back as it was, through the database", () => {
    const saved = toSaved("paint=black&scene=sunset&doors=1", ALL, options);
    const back = readSaved(JSON.parse(JSON.stringify(saved)));
    expect(back).toEqual(saved);
    expect(savedQuery(back!, options)).toBe("paint=black&scene=sunset&doors=1");
    expect(priceWith(1000, savedOptions(saved, options).chosen)).toBe(1190);
  });

  it("leaves out, and does not charge for, parts the model does not have", () => {
    const saved = toSaved("paint=black", ["paint"], options);
    expect(saved.selection).toEqual({ paint: "black" });
    expect(priceWith(1000, savedOptions(saved, options).chosen)).toBe(1150);
  });

  it("keeps the paint when another one becomes the default", () => {
    const saved = toSaved("", ALL, options);
    const later = options.map((o) =>
      o.type === "paint" ? { ...o, isDefault: o.id === "black" } : o,
    );
    expect(savedQuery(saved, later)).toBe("paint=red");
  });

  it("says when an option is gone, and still opens", () => {
    const saved = toSaved("paint=black", ALL, options);
    const later = options.filter((o) => o.id !== "black");
    expect(savedOptions(saved, later)).toMatchObject({ gone: true });
    expect(savedQuery(saved, later)).toBe("");
  });

  it("refuses a row that holds something else", () => {
    expect(readSaved({})).toBeNull();
    expect(readSaved(null)).toBeNull();
  });
});
