import { defaultSelection, type RoomOption, type Selection } from "./options";
import { ROOM_SCENES, type RoomScene } from "./scenes";
import { SEAT_NAMES, type SeatName } from "./seats";
import { ROOM_VIEWS, type RoomView } from "./views";

/** Everything a link to a 3D room carries. */
export type RoomConfig = {
  selection: Selection;
  scene: RoomScene;
  lights: boolean;
  doors: boolean;
  /** Null once the visitor moved the camera; a link then opens on the usual view. */
  view: RoomView | null;
  seat: SeatName | null;
};

const OPTION_TYPES = ["paint", "wheel", "interior"] as const;
const KEYS = [...OPTION_TYPES, "scene", "lights", "doors", "view", "seat"];

const oneOf = <T extends string>(
  values: readonly T[],
  value: string | null,
): T | null => values.find((v) => v === value) ?? null;

/**
 * The configuration in a link's query. Whatever is missing, misspelt or no
 * longer on offer gets its default, so an old link still opens.
 */
export function readConfig(
  query: URLSearchParams,
  options: readonly RoomOption[],
): RoomConfig {
  const selection = defaultSelection(options);
  for (const type of OPTION_TYPES) {
    const id = query.get(type);
    if (options.some((o) => o.type === type && o.id === id))
      selection[type] = id!;
  }
  return {
    selection,
    scene: oneOf(ROOM_SCENES, query.get("scene")) ?? "dark",
    lights: query.get("lights") === "1",
    doors: query.get("doors") === "1",
    view: oneOf(ROOM_VIEWS, query.get("view")) ?? "quarter",
    seat: oneOf(SEAT_NAMES, query.get("seat")),
  };
}

/** `query` with the configuration in it: only what differs from the defaults. */
export function writeConfig(
  query: URLSearchParams,
  config: RoomConfig,
  options: readonly RoomOption[],
): URLSearchParams {
  const next = new URLSearchParams(query);
  for (const key of KEYS) next.delete(key);
  const defaults = defaultSelection(options);
  for (const type of OPTION_TYPES) {
    const id = config.selection[type];
    if (id && id !== defaults[type]) next.set(type, id);
  }
  if (config.scene !== "dark") next.set("scene", config.scene);
  if (config.lights) next.set("lights", "1");
  if (config.doors) next.set("doors", "1");
  if (config.seat) next.set("seat", config.seat);
  else if (config.view && config.view !== "quarter")
    next.set("view", config.view);
  return next;
}
