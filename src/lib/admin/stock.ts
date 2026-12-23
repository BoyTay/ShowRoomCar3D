import type { SpotId } from "@/lib/lobby/spots";
import type { CarStatus } from "@/lib/catalog/status";

/** A car as the admin pages list it. */
export type StockCar = {
  id: string;
  /** Brand and model, without the year. */
  name: string;
  year: number;
  /** In VND. */
  price: number;
  status: CarStatus;
  condition: "new" | "used";
  published: boolean;
  /** Address of the small cover photo. */
  cover: string | null;
  hasModel: boolean;
  spot: SpotId | null;
  /** How many customers saved it. */
  likes: number;
};

export type Lack = "cover" | "model";

/** What a car still needs before customers see all of it. */
export function lacks(car: Pick<StockCar, "cover" | "hasModel">): Lack[] {
  const missing: Lack[] = [];
  if (!car.cover) missing.push("cover");
  if (!car.hasModel) missing.push("model");
  return missing;
}

const TABS = {
  all: () => true,
  on: (car: StockCar) => car.published,
  off: (car: StockCar) => !car.published,
  missing: (car: StockCar) => lacks(car).length > 0,
};
export type StockTab = keyof typeof TABS;
export const STOCK_TABS = Object.keys(TABS) as StockTab[];

/** Orders of the list; `new` is the order the cars come in. */
const SORTS = {
  new: () => 0,
  up: (a: StockCar, b: StockCar) => a.price - b.price,
  down: (a: StockCar, b: StockCar) => b.price - a.price,
};
export type StockSort = keyof typeof SORTS;
export const STOCK_SORTS = Object.keys(SORTS) as StockSort[];

/**
 * The cars of one tab that match the words typed, sorted, with how many cars
 * each tab has for the same words.
 */
export function filterStock(
  cars: StockCar[],
  { q, tab, sort }: { q: string; tab: StockTab; sort: StockSort },
) {
  const words = q.trim().toLowerCase();
  const found = cars.filter((c) =>
    `${c.name} ${c.year}`.toLowerCase().includes(words),
  );
  const counts = Object.fromEntries(
    STOCK_TABS.map((key) => [key, found.filter(TABS[key]).length]),
  ) as Record<StockTab, number>;
  return {
    cars: found.filter(TABS[tab]).toSorted(SORTS[sort]),
    counts,
  };
}

/** Which car stands on each place of the hall. */
export type HallPlaces = Partial<Record<SpotId, string>>;
export type HallMove = { spot: SpotId; carId: string | null };

export function spotOfCar(hall: HallPlaces, carId: string): SpotId | null {
  const entry = Object.entries(hall).find(([, id]) => id === carId);
  return entry ? (entry[0] as SpotId) : null;
}

/**
 * The hall after a car is put on a place, or the place is emptied. The car that
 * stood there takes the newcomer's old place, or leaves the hall when there is
 * none.
 */
export function moveInHall(
  hall: HallPlaces,
  { spot, carId }: HallMove,
): HallPlaces {
  const next = { ...hall };
  const before = hall[spot];
  const from = carId ? spotOfCar(hall, carId) : null;
  if (from) {
    if (before) next[from] = before;
    else delete next[from];
  }
  if (carId) next[spot] = carId;
  else delete next[spot];
  return next;
}

/** The move that takes `move` back. */
export function undoMove(
  hall: HallPlaces,
  { spot, carId }: HallMove,
): HallMove {
  const from = carId ? spotOfCar(hall, carId) : null;
  return from ? { spot: from, carId } : { spot, carId: hall[spot] ?? null };
}
