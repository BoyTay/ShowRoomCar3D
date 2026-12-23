"use client";

import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import type { Locale } from "@/i18n/routing";
import { cardFacts } from "@/lib/catalog/card-facts";
import { formatMoney } from "@/lib/money";

export type PreviewCar = {
  name: string;
  year: string;
  price: number | null;
  condition: string;
  mileageKm: number | null;
  horsepower: number | null;
  accel: number | null;
};

/**
 * The customer's card (CarCard) with what is typed so far, on the site's dark
 * ground. Without the link and the heart: there is nothing to press here.
 */
export function CardPreview({
  car,
  cover,
}: {
  car: PreviewCar;
  cover: string | null;
}) {
  const t = useTranslations("Cars.facts");
  const locale = useLocale();
  const facts = cardFacts(t, car);
  return (
    <div className="dark bg-background text-foreground rounded-lg p-4">
      <Image
        src={cover ?? "/placeholder-car.svg"}
        alt=""
        width={640}
        height={360}
        unoptimized
        className="bg-card mb-3.5 aspect-video w-full rounded-sm object-cover"
      />
      <p className="text-lg leading-snug font-semibold break-words">
        {car.name}{" "}
        <span className="text-muted-foreground font-normal">{car.year}</span>
      </p>
      {car.price === null ? null : (
        <p className="mt-1 font-semibold">
          {formatMoney(car.price, "VND", locale as Locale)}
        </p>
      )}
      {facts.length > 0 ? (
        <ul className="text-muted-foreground mt-2 flex flex-wrap gap-x-4.5 gap-y-0.5 text-[0.9375rem]">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
