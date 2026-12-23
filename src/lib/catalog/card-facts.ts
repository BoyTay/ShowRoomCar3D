import type { useTranslations } from "next-intl";

/** The short facts under a car's price. What is not known is left out. */
export function cardFacts(
  t: ReturnType<typeof useTranslations<"Cars.facts">>,
  car: {
    horsepower?: number | null;
    accel?: number | null;
    condition?: string | null;
    mileageKm?: number | null;
  },
): string[] {
  return [
    car.horsepower != null && t("horsepower", { value: car.horsepower }),
    car.accel != null && t("accel", { value: car.accel }),
    car.condition === "new" && t("new"),
    car.condition === "used" &&
      car.mileageKm != null &&
      t("mileage", { value: car.mileageKm }),
  ].filter((fact) => typeof fact === "string");
}
