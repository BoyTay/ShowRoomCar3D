import { z } from "zod";
import type { OptionType, RoomOption } from "./options";
import { ROOM_SCENES } from "./scenes";
import { SEAT_NAMES } from "./seats";
import { readConfig, writeConfig, type RoomConfig } from "./share";
import { ROOM_VIEWS } from "./views";

/** How many configurations one account keeps. */
export const MAX_SAVED = 50;

export const optionTypes = z.array(z.enum(["paint", "wheel", "interior"]));

/**
 * `saved_configs.options_json`. All choices by name, defaults too: the showroom
 * may later make another paint the default.
 */
const savedSchema = z.object({
  selection: z.object({
    paint: z.string().optional(),
    wheel: z.string().optional(),
    interior: z.string().optional(),
  }),
  scene: z.enum(ROOM_SCENES).catch("dark"),
  lights: z.boolean().catch(false),
  doors: z.boolean().catch(false),
  view: z.enum(ROOM_VIEWS).catch("quarter"),
  seat: z.enum(SEAT_NAMES).nullable().catch(null),
});
export type SavedConfig = z.infer<typeof savedSchema>;

/** What to keep of a room's address; `shown` are the parts its model has. */
export function toSaved(
  query: string,
  shown: readonly OptionType[],
  options: readonly RoomOption[],
): SavedConfig {
  const config = readConfig(new URLSearchParams(query), options);
  const selection: RoomConfig["selection"] = {};
  for (const type of ["paint", "wheel", "interior"] as const)
    if (shown.includes(type) && config.selection[type])
      selection[type] = config.selection[type];
  return savedSchema.parse({ ...config, selection });
}

/** Null when the row holds something else. */
export const readSaved = (json: unknown): SavedConfig | null =>
  savedSchema.safeParse(json).data ?? null;

/** The choices still on offer, and whether one of them is gone. */
export function savedOptions(
  saved: SavedConfig,
  options: readonly RoomOption[],
): { chosen: RoomOption[]; gone: boolean } {
  const ids = Object.values(saved.selection).filter(Boolean);
  const chosen = ids.flatMap((id) => options.find((o) => o.id === id) ?? []);
  return { chosen, gone: chosen.length < ids.length };
}

/** The query that opens the room as it was saved. */
export const savedQuery = (
  saved: SavedConfig,
  options: readonly RoomOption[],
): string =>
  writeConfig(
    new URLSearchParams(),
    {
      ...saved,
      selection: Object.fromEntries(
        savedOptions(saved, options).chosen.map((o) => [o.type, o.id]),
      ),
    },
    options,
  ).toString();

export const priceWith = (carPrice: number, chosen: readonly RoomOption[]) =>
  chosen.reduce((sum, option) => sum + option.priceDelta, carPrice);
