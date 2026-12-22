import type { LobbyCar } from "./types";

type Named = Pick<LobbyCar, "brandName" | "modelName" | "year">;

/** "Brand Model": the label's heading. */
export function carTitle(car: Named): string {
  return `${car.brandName} ${car.modelName}`;
}
