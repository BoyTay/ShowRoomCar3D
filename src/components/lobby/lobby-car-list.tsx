"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { carListName } from "@/lib/lobby/label";
import { orderByX } from "@/lib/lobby/nav";
import { lobbyPrice } from "@/lib/lobby/price";
import { carButtonId } from "./ids";
import { useLobby, useLobbyStore } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

/**
 * The hall's cars as DOM buttons, left to right: what screen readers and the
 * keyboard use, since the canvas is aria-hidden. Visually hidden until one of
 * its buttons has focus (like a skip link). Focusing a car shows its label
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
  const load = useLobby((s) => s.load);
  const order = useMemo(() => orderByX(cars.map((c) => c.slot)), [cars]);

  return (
    <div className="absolute bottom-24 left-4 z-20">
      {/* The explicit role keeps the list in Safari, which drops it for list-style: none. */}
      <ul
        role="list"
        aria-label={t("list")}
        className="sr-only flex max-h-[50vh] flex-col gap-1 overflow-y-auto rounded-lg bg-black/85 p-2 text-sm text-white shadow-lg focus-within:not-sr-only"
      >
        {order.map((index) => {
          const car = cars[index]!;
          const badge = statusBadge(car.status);
          const name = carListName(
            car,
            lobbyPrice(car.priceVnd, "VND", {}, locale).main,
            badge ? tStatus(badge) : null,
          );
          return (
            <li key={car.slug}>
              <button
                type="button"
                id={carButtonId(car.slug)}
                data-testid={`lobby-car-${car.slug}`}
                data-load={load[car.slug]?.status ?? "idle"}
                data-slot-x={car.slot.x}
                className="w-full rounded px-2 py-1 text-left outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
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
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
