"use client";

import { useLocale, useTranslations } from "next-intl";
import { useLayoutEffect, type Ref } from "react";
import type { StoreApi } from "zustand/vanilla";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { carTitle } from "@/lib/lobby/label";
import { lobbyPrice } from "@/lib/lobby/price";
import type { LobbyCar } from "@/lib/lobby/types";
import { useLobby, useLobbyStore, type LobbyState } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

/** The label stays this long, so that the mouse can get from the car to it. */
const LINGER_MS = 350;
let leaving: ReturnType<typeof setTimeout> | undefined;

/** The mouse is on a car, its dot or its label. */
export function showLabel(store: StoreApi<LobbyState>, slug: string) {
  clearTimeout(leaving);
  store.getState().hover(slug);
}

/** The mouse has left them. */
export function hideLabel(store: StoreApi<LobbyState>, slug: string) {
  clearTimeout(leaving);
  leaving = setTimeout(() => {
    const s = store.getState();
    if (s.hoveredSlug === slug) s.hover(null);
  }, LINGER_MS);
}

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
  const t = useTranslations("Lobby");
  const store = useLobbyStore();
  const text = useLabelText(car);
  const { openCar } = useHallActions();
  return (
    // It can come up right under the mouse and cover the car: a click on it is
    // a click on the car.
    <div
      data-testid="lobby-label"
      className="pointer-events-auto flex cursor-pointer flex-col gap-0.5 rounded-lg bg-black/80 px-3 py-2 text-sm whitespace-nowrap text-white shadow-lg"
      onPointerEnter={() => showLabel(store, car.slug)}
      onPointerLeave={() => hideLabel(store, car.slug)}
      // The list button keeps the focus: losing it would take the label away
      // before the press became a click.
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => openCar(car.slug)}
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
      {/* For the mouse: with the keyboard, Enter opens the car's panel, which
          has the same link. */}
      <Link
        href={`/cars/${car.slug}`}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={buttonVariants({ size: "sm", className: "mt-2" })}
      >
        {t("details")}
      </Link>
    </div>
  );
}

/**
 * Name and price of the car that is pointed at (or has the keyboard's focus)
 * and is not the open one. The scene moves the box over the car every frame.
 * A new car gets a new box, placed before it is seen: one left where the last
 * label was could take the mouse away from the car.
 */
export function CarLabel({ ref }: { ref: Ref<HTMLDivElement> }) {
  const car = useLobby((s) =>
    s.hoveredSlug !== null && s.hoveredSlug !== s.selectedSlug
      ? s.cars.find((c) => c.slug === s.hoveredSlug)
      : undefined,
  );
  const store = useLobbyStore();
  const slug = car?.slug;
  useLayoutEffect(() => {
    if (slug) store.getState().camera?.follow();
  }, [slug, store]);
  return (
    <div
      key={slug}
      ref={ref}
      data-label={slug}
      className="invisible absolute top-0 left-0 w-max"
    >
      {car ? <LabelCard car={car} /> : null}
    </div>
  );
}
