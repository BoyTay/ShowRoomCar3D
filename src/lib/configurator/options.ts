import type { Database } from "@/types/database";

export type OptionType = Database["public"]["Enums"]["option_type"];

/** Order the groups are shown in. */
const GROUP_ORDER: readonly OptionType[] = ["paint", "wheel", "interior"];

/** One choice of the 3D room, already in the visitor's language. */
export type RoomOption = {
  id: string;
  type: OptionType;
  /** Name of the GLB material it recolours. */
  materialKey: string;
  name: string;
  /** Added to the car's price, in VND. */
  priceDelta: number;
  /** "#RRGGBB", or null to keep the model's own colour. */
  hex: string | null;
  isDefault: boolean;
};

export type OptionGroup = {
  type: OptionType;
  materialKey: string;
  options: RoomOption[];
};

/** Chosen option id per type. */
export type Selection = Partial<Record<OptionType, string>>;

/**
 * The groups worth showing: those with options whose material the loaded model
 * really has, so nobody gets a button that changes nothing.
 */
export function groupOptions(
  options: readonly RoomOption[],
  materials: readonly string[],
): OptionGroup[] {
  return GROUP_ORDER.flatMap((type) => {
    const ofType = options.filter(
      (o) => o.type === type && materials.includes(o.materialKey),
    );
    const [first] = ofType;
    return first
      ? [{ type, materialKey: first.materialKey, options: ofType }]
      : [];
  });
}

/** What the room opens with: each type's default, else its first option. */
export function defaultSelection(options: readonly RoomOption[]): Selection {
  const selection: Selection = {};
  for (const type of GROUP_ORDER) {
    const ofType = options.filter((o) => o.type === type);
    const chosen = ofType.find((o) => o.isDefault) ?? ofType[0];
    if (chosen) selection[type] = chosen.id;
  }
  return selection;
}

export function chosenOption(
  group: OptionGroup,
  selection: Selection,
): RoomOption | undefined {
  return group.options.find((o) => o.id === selection[group.type]);
}

/** VND to add to the car's price for the choices in the shown groups. */
export function optionsTotal(
  groups: readonly OptionGroup[],
  selection: Selection,
): number {
  return groups.reduce(
    (sum, group) => sum + (chosenOption(group, selection)?.priceDelta ?? 0),
    0,
  );
}

/** Colour per material name; null means the model's own colour. */
export function colorsFor(
  groups: readonly OptionGroup[],
  selection: Selection,
): Record<string, string | null> {
  return Object.fromEntries(
    groups.map((g) => [g.materialKey, chosenOption(g, selection)?.hex ?? null]),
  );
}
