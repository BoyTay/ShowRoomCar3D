import { describe, expect, test } from "vitest";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>(
    (acc, [key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      if (typeof value === "string") acc[path] = value;
      else Object.assign(acc, flatten(value, path));
      return acc;
    },
    {},
  );
}

describe("translation files", () => {
  const viFlat = flatten(vi as Tree);
  const enFlat = flatten(en as Tree);

  test("vi and en have exactly the same keys", () => {
    expect(Object.keys(enFlat).sort()).toEqual(Object.keys(viFlat).sort());
  });

  test("no translation is empty", () => {
    const empty = [...Object.entries(viFlat), ...Object.entries(enFlat)]
      .filter(([, value]) => value.trim() === "")
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });
});
