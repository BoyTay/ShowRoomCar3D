"use client";

import { Html } from "@react-three/drei";
import { useLocale, useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useSyncExternalStore,
  type RefObject,
} from "react";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { carTitle } from "@/lib/lobby/label";
import { lobbyPrice } from "@/lib/lobby/price";
import type { LobbyCar } from "@/lib/lobby/types";
import { useLobby } from "./lobby-store";

/** Height of the label above a slot's origin, before the slot's scale. */
const LABEL_HEIGHT = 1.9;
const NARROW_QUERY = "(max-width: 767px)";

/**
 * Where the hover label goes: drei <Html> portals it into `overlay` (a DOM
 * layer over the canvas), unless `docked` pins it to the bottom of the hero.
 */
export const LabelLayerContext = createContext<{
  overlay: RefObject<HTMLDivElement | null>;
  docked: boolean;
} | null>(null);

function subscribeNarrow(onChange: () => void) {
  const query = matchMedia(NARROW_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on screens narrower than 768 px. */
export function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => matchMedia(NARROW_QUERY).matches,
    () => false,
  );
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

/**
 * The card itself. Plain markup with no hooks: drei <Html> renders it in a
 * React root of its own, which sees none of the page's contexts.
 */
function LabelCard({ text }: { text: LabelText }) {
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

/** True when `slug` should show its label: hovered, and not the open car. */
function useLabelShown(slug: string): boolean {
  return useLobby((s) => s.hoveredSlug === slug && s.selectedSlug !== slug);
}

function FloatingLabel({
  car,
  overlay,
}: {
  car: LobbyCar;
  overlay: RefObject<HTMLDivElement | null>;
}) {
  const text = useLabelText(car);
  return (
    <Html
      // The overlay div is mounted long before any car is hovered.
      portal={overlay as RefObject<HTMLElement>}
      center
      position={[0, LABEL_HEIGHT * car.slot.scale, 0]}
      zIndexRange={[5, 0]}
    >
      <LabelCard text={text} />
    </Html>
  );
}

/**
 * Hover label of one car, floating above its podium. Lives inside the slot's
 * (unscaled) group in the Canvas. Renders nothing when the label is docked.
 */
export function CarLabel({ car }: { car: LobbyCar }) {
  const layer = useContext(LabelLayerContext);
  const shown = useLabelShown(car.slug);
  if (!layer || layer.docked || !shown) return null;
  return <FloatingLabel car={car} overlay={layer.overlay} />;
}

function DockedCard({ car }: { car: LobbyCar }) {
  const text = useLabelText(car);
  return <LabelCard text={text} />;
}

/**
 * The label on low quality and narrow screens: fixed at the bottom of the hero
 * instead of following the car. DOM side, outside the Canvas.
 */
export function LobbyLabelDock() {
  const car = useLobby((s) =>
    s.hoveredSlug !== null && s.hoveredSlug !== s.selectedSlug
      ? s.cars.find((c) => c.slug === s.hoveredSlug)
      : undefined,
  );
  if (!car) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-52 z-10 flex justify-center px-6">
      <DockedCard car={car} />
    </div>
  );
}
