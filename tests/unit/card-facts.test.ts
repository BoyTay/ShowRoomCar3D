import { expect, test } from "vitest";
import { cardFacts } from "@/lib/catalog/card-facts";

const t = ((key: string, values?: { value: number }) =>
  values ? `${key}:${values.value}` : key) as unknown as Parameters<
  typeof cardFacts
>[0];

test("leaves out what is not known", () => {
  expect(cardFacts(t, {})).toEqual([]);
  expect(
    cardFacts(t, { horsepower: 0, condition: "used", mileageKm: null }),
  ).toEqual(["horsepower:0"]);
});

test("a new car says so instead of its mileage", () => {
  expect(cardFacts(t, { accel: 3.4, condition: "new", mileageKm: 12 })).toEqual(
    ["accel:3.4", "new"],
  );
  expect(cardFacts(t, { condition: "used", mileageKm: 12 })).toEqual([
    "mileage:12",
  ]);
});
