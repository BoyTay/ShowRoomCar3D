import { names } from "./match";

type Car = {
  name: string;
  model: string;
  price: number;
  /** Its price as the customer reads it. */
  priceText: string;
  taken: string | null;
  topSpeed: number | null;
  accel: number | null;
  power: number | null;
};

/** Enough for "and after that one?" without filling the free quota. */
const PLACES = 5;

const ORDERS: [string, (car: Car) => number | null, 1 | -1, string][] = [
  ["Fastest (top speed)", (car) => car.topSpeed, -1, "km/h"],
  ["Quickest to 100 km/h", (car) => car.accel, 1, "s"],
  ["Most powerful", (car) => car.power, -1, "hp"],
  ["Cheapest", (car) => car.price, 1, ""],
  ["Most expensive", (car) => car.price, -1, ""],
];

/** The cars of the last answer that named several: what "those" means. */
export function carsMeant<T extends { model: string }>(
  answers: readonly string[],
  cars: readonly T[],
): T[] {
  for (const answer of answers.toReversed()) {
    const said = cars.filter((car) => names(answer, car.model));
    if (said.length > 1) return said;
  }
  return [];
}

/** A language model compares numbers badly: it gets the order, ready made. */
export function rankings(title: string, cars: readonly Car[]): string {
  const lines = ORDERS.map(([label, value, direction, unit]) => {
    const order = cars
      .flatMap((car) => {
        const at = value(car);
        return at === null ? [] : [{ car, at }];
      })
      .sort((a, b) => (a.at - b.at) * direction)
      .slice(0, PLACES)
      .map(({ car, at }) => {
        const shown = unit ? `${at} ${unit}` : car.priceText;
        return `${car.name} (${[shown, car.taken].filter(Boolean).join(", ")})`;
      });
    return order.length > 0 && `${label}: ${order.join("; ")}`;
  });
  return [title, ...lines.filter(Boolean)].join("\n");
}
