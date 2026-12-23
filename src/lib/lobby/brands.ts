import type { LobbyCar } from "./types";

/** The hall's brands in alphabetical order, each once. */
export function brandsOf(cars: Pick<LobbyCar, "brandName">[]): string[] {
  return [...new Set(cars.map((c) => c.brandName))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

/** Whether the hall's filter lets this car through; no brand: every car. */
export const ofBrand = (
  car: Pick<LobbyCar, "brandName">,
  brand: string | null,
) => brand === null || car.brandName === brand;
