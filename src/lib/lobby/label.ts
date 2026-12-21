import type { LobbyCar } from "./types";

type Named = Pick<LobbyCar, "brandName" | "modelName" | "year">;

/** "Brand Model": the label's heading. */
export function carTitle(car: Named): string {
  return `${car.brandName} ${car.modelName}`;
}

/**
 * Name of a car in the hall's keyboard list: "Brand Model Year, <VND price>",
 * plus ", <status>" for a car that is not available.
 */
export function carListName(
  car: Named,
  priceVnd: string,
  status: string | null,
): string {
  const parts = [`${carTitle(car)} ${car.year}`, priceVnd];
  if (status) parts.push(status);
  return parts.join(", ");
}
