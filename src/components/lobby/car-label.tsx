"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Ref } from "react";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { carTitle } from "@/lib/lobby/label";
import { lobbyPrice } from "@/lib/lobby/price";
import type { LobbyCar } from "@/lib/lobby/types";
import { useLobby } from "./lobby-store";

type LabelText = {
  title: string;
  year: number;
  main: string;
  approx: string | null;
  status: string | null;
  error: string | null;
};

/** The label's lines for `car`, in the current locale and display currency. */
function useLabelText(car: LobbyCar): LabelText {
  const t = useTranslations("Lobby");
  const tCurrency = useTranslations("Currency");
  const tStatus = useTranslations("Cars.status");
  const locale = useLocale() as Locale;
  // From the store, so a currency change re-renders the label, not the Canvas.
  const currency = useLobby((s) => s.currency);
  const rates = useLobby((s) => s.rates);
  const failed = useLobby((s) => s.load[car.slug]?.status === "error");
  const { main, approxAmount } = lobbyPrice(
    car.priceVnd,
    currency,
    rates,
    locale,
  );
  const badge = statusBadge(car.status);
  return {
    title: carTitle(car),
    year: car.year,
    main,
    approx: approxAmount ? tCurrency("approx", { amount: approxAmount }) : null,
    status: badge ? tStatus(badge) : null,
    error: failed ? t("modelError") : null,
  };
}

function LabelCard({ car }: { car: LobbyCar }) {
  const text = useLabelText(car);
  return (
    <div
      data-testid="lobby-label"
      className="flex flex-col gap-0.5 rounded-lg bg-black/80 px-3 py-2 text-sm whitespace-nowrap text-white shadow-lg"
    >
      <span className="font-semibold">{text.title}</span>
      <span className="text-white/80">{text.year}</span>
      <span>{text.main}</span>
      {text.approx ? (
        <span className="text-xs text-white/80">{text.approx}</span>
      ) : null}
      {text.status ? (
        <span className="mt-1 inline-flex w-fit rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium">
          {text.status}
        </span>
      ) : null}
      {text.error ? (
        <span className="text-xs text-red-300">{text.error}</span>
      ) : null}
    </div>
  );
}

/**
 * Name and price of the car that is pointed at (or has the keyboard's focus)
 * and is not the open one. The scene moves the box over the car every frame.
 */
export function CarLabel({ ref }: { ref: Ref<HTMLDivElement> }) {
  const car = useLobby((s) =>
    s.hoveredSlug !== null && s.hoveredSlug !== s.selectedSlug
      ? s.cars.find((c) => c.slug === s.hoveredSlug)
      : undefined,
  );
  return (
    <div ref={ref} className="absolute top-0 left-0 w-max">
      {car ? <LabelCard car={car} /> : null}
    </div>
  );
}
