import { describe, expect, it } from "vitest";
import { openingLevels } from "@/lib/configurator/opening";
import type { RoomOption } from "@/lib/configurator/options";
import {
  readConfig,
  writeConfig,
  type RoomConfig,
} from "@/lib/configurator/share";

const option = (
  id: string,
  type: RoomOption["type"],
  isDefault = false,
): RoomOption => ({
  id,
  type,
  materialKey: type,
  name: id,
  priceDelta: 0,
  hex: null,
  isDefault,
});
const options = [
  option("black", "paint"),
  option("red", "paint", true),
  option("steel", "wheel", true),
  option("tan", "interior", true),
  option("grey", "interior"),
];
const read = (query: string) => readConfig(new URLSearchParams(query), options);
const write = (config: RoomConfig, query = "") =>
  writeConfig(new URLSearchParams(query), config, options).toString();

const DEFAULTS: RoomConfig = {
  selection: { paint: "red", wheel: "steel", interior: "tan" },
  scene: "dark",
  lights: false,
  doors: false,
  view: "quarter",
  seat: null,
};

describe("a link to a configuration", () => {
  it("opens exactly what was shared", () => {
    const config: RoomConfig = {
      selection: { paint: "black", wheel: "steel", interior: "grey" },
      scene: "sunset",
      lights: true,
      doors: true,
      view: "rear",
      seat: null,
    };
    expect(read(write(config))).toEqual(config);
    const seated: RoomConfig = { ...config, view: null, seat: "passenger" };
    expect(read(write(seated))).toEqual({ ...seated, view: "quarter" });
  });

  it("stays plain while nothing was changed", () => {
    expect(read("")).toEqual(DEFAULTS);
    expect(write(DEFAULTS)).toBe("");
    expect(write({ ...DEFAULTS, view: null })).toBe("");
  });

  it("falls back where a value is unknown, or belongs to another part", () => {
    expect(
      read("paint=gone&wheel=black&scene=moon&lights=yes&view=x&seat=boot"),
    ).toEqual(DEFAULTS);
  });

  it("replaces its own values and keeps the rest of the query", () => {
    expect(
      write({ ...DEFAULTS, scene: "light" }, "utm=a&scene=dark&doors=1"),
    ).toBe("utm=a&scene=light");
  });
});

describe("openingLevels", () => {
  it("lights the lamps first, then the room, and ends on the plain room", () => {
    expect(openingLevels(0)).toEqual({ lamps: 0, room: 0, done: false });
    expect(openingLevels(1.3)).toEqual({ lamps: 1, room: 0, done: false });
    expect(openingLevels(3.1)).toEqual({ lamps: 0, room: 1, done: true });
  });
});
