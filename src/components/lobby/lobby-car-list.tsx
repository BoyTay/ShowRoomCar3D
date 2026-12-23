"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { ofBrand } from "@/lib/lobby/brands";
import { carTitle } from "@/lib/lobby/label";
import { walkOrder } from "@/lib/lobby/nav";
import { lobbyPrice } from "@/lib/lobby/price";
import { floorOf } from "@/lib/lobby/spots";
import { carButtonId } from "./ids";
import { useLobby, useLobbyStore } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

/**
 * The hall's cars as a row of buttons, floor by floor, along the foot of the
 * hall (phones swipe it sideways): what everyone picks a car from, and all that
 * screen readers get, since the canvas is aria-hidden. The line over the
 * current car is lit. Focusing a car shows its label
 * without moving the camera; Enter or a click opens it (panel and URL), and
 * closing the panel brings focus back to its button.
 */
export function LobbyCarList() {
  const t = useTranslations("Lobby");
  const tStatus = useTranslations("Cars.status");
  const locale = useLocale() as Locale;
  const store = useLobbyStore();
  const actions = useHallActions();
  const cars = useLobby((s) => s.cars);
  const brand = useLobby((s) => s.brand);
  const load = useLobby((s) => s.load);
  const focusedIndex = useLobby((s) => s.focusedIndex);
  const list = useRef<HTMLUListElement>(null);

  // Keep the current car in sight in the row, without scrolling the page.
  useEffect(() => {
    const ul = list.current;
    const item = ul?.querySelector("[aria-current]")?.parentElement;
    if (ul && item) ul.scrollTo({ left: item.offsetLeft - ul.offsetLeft - 20 });
  }, [focusedIndex, brand]);
  const order = useMemo(
    () =>
      walkOrder(cars.map((c) => c.slot)).filter((i) =>
        ofBrand(cars[i]!, brand),
      ),
    [cars, brand],
  );

  return (
    // The explicit role keeps the list in Safari, which drops it for list-style: none.
    <ul
      ref={list}
      role="list"
      aria-label={t("list")}
      className="pointer-events-auto flex snap-x [scrollbar-width:none] overflow-x-auto text-white max-lg:-mx-5 max-lg:px-5"
    >
      {order.map((index) => {
        const car = cars[index]!;
        const badge = statusBadge(car.status);
        return (
          <li
            key={car.slug}
            className="w-44 shrink-0 snap-start lg:w-auto lg:min-w-48 lg:flex-1"
          >
            <button
              type="button"
              id={carButtonId(car.slug)}
              data-testid={`lobby-car-${car.slug}`}
              data-load={load[car.slug]?.status ?? "idle"}
              data-spot={car.spot}
              data-floor={floorOf(car.slot)}
              data-slot-x={car.slot.x}
              aria-current={index === focusedIndex ? "true" : undefined}
              className="aria-[current]:border-selected min-h-16 w-full border-t-2 border-white/25 px-3 py-2.5 text-left text-[0.9375rem] font-medium text-white/80 transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset aria-[current]:text-white"
              onFocus={() => {
                const s = store.getState();
                s.hover(car.slug);
                s.focus(index);
              }}
              onBlur={() => {
                const s = store.getState();
                if (s.hoveredSlug === car.slug) s.hover(null);
              }}
              // Enter presses the button; the hall's own Enter only handles
              // key presses on the hall itself, so it is not opened twice.
              onClick={() => actions.openCar(car.slug)}
            >
              {carTitle(car)}{" "}
              <span className="font-normal text-white/75">{car.year}</span>
              <span className="sr-only">, </span>
              <span className="block text-sm font-normal text-white/75">
                {lobbyPrice(car.priceVnd, "VND", {}, locale).main}
                {badge ? `, ${tStatus(badge)}` : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
