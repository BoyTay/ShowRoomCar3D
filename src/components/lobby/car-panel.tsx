"use client";

import { IconChevronLeft } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { Suspense, useEffect, useRef } from "react";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { CompareToggle } from "@/components/compare/compare-toggle";
import { PaintSample } from "@/components/paint-sample";
import { Button, buttonVariants } from "@/components/ui/button";
import { getPathname, Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { statusBadge } from "@/lib/catalog/status";
import { pickLocale } from "@/lib/i18n-text";
import { carTitle } from "@/lib/lobby/label";
import { lobbyPrice } from "@/lib/lobby/price";
import type { LobbyCar } from "@/lib/lobby/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { CAR_PANEL_HEADING_ID } from "./ids";
import { useLobby } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

/** Same footprint as the heart (Button size="icon") while it suspends. */
function FavoritePlaceholder() {
  return <span className="inline-block size-8 shrink-0" aria-hidden />;
}

/** The car's main figures; a figure the car lacks is left out. */
function useSpecRows(car: LobbyCar): { label: string; value: string }[] {
  const t = useTranslations("Car.specs");
  const { horsepower, accel0100, topSpeedKmh } = car.specs;
  return [
    horsepower != null && {
      label: t("horsepower"),
      value: t("horsepowerValue", { value: horsepower }),
    },
    accel0100 != null && {
      label: t("accel"),
      value: t("accelValue", { value: accel0100 }),
    },
    topSpeedKmh != null && {
      label: t("topSpeed"),
      value: t("topSpeedValue", { value: topSpeedKmh }),
    },
  ].filter((row): row is { label: string; value: string } => Boolean(row));
}

/**
 * The model's paints, tried on the car in the hall. None is chosen at first:
 * the car stands there in its own colour, which need not be one on offer.
 */
function Paints({ car }: { car: LobbyCar }) {
  const t = useTranslations("Lobby");
  const locale = useLocale() as Locale;
  const load = useLobby((s) => s.load[car.slug]);
  const chosenId = useLobby((s) => s.paint[car.slug]);
  const setPaint = useLobby((s) => s.setPaint);
  const flat = useLobby((s) => s.mode === "2d");
  // Only paints that change something: the model must have come with a part
  // of that name (until it has come, take it that it does).
  const paints = car.paints.filter(
    (p) => load?.materials?.includes(p.materialKey) ?? true,
  );
  if (flat || !car.glbUrl || load?.status === "error" || paints.length < 2)
    return null;
  const price = (vnd: number) =>
    vnd > 0
      ? t("paintExtra", { amount: formatMoney(vnd, "VND", locale) })
      : t("paintIncluded");
  const chosen = paints.find((p) => p.id === chosenId);
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t("paint")}</legend>
      <p aria-live="polite" className="mb-2 text-sm">
        {chosen ? (
          <>
            <span className="font-medium">
              {pickLocale(chosen.name, locale)}
            </span>
            , {price(chosen.priceDelta)}
          </>
        ) : (
          t("paintHint")
        )}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {paints.map((p) => (
          <PaintSample
            key={p.id}
            group={`paint-${car.slug}`}
            id={p.id}
            name={pickLocale(p.name, locale)}
            price={price(p.priceDelta)}
            hex={p.hex}
            checked={p.id === chosenId}
            onChoose={(id) => setPaint(car.slug, id)}
          />
        ))}
      </div>
    </fieldset>
  );
}

/**
 * Info panel of the open car (`selectedSlug`): a non-modal dialog sliding in
 * from the right (a bottom sheet under 768 px; no slide with reduced motion).
 * Opening a car moves focus to its heading; closing it is the hall's job
 * (focus returns to the car's list button). Nothing here asks the server:
 * the data is the lobby's own.
 */
export function CarPanel() {
  const car = useLobby((s) =>
    s.selectedSlug === null
      ? undefined
      : s.cars.find((c) => c.slug === s.selectedSlug),
  );
  if (!car) return null;
  return <CarPanelBody car={car} />;
}

function CarPanelBody({ car }: { car: LobbyCar }) {
  const t = useTranslations("Lobby");
  const tCar = useTranslations("Car");
  const tCurrency = useTranslations("Currency");
  const tStatus = useTranslations("Cars.status");
  const locale = useLocale() as Locale;
  const currency = useLobby((s) => s.currency);
  const rates = useLobby((s) => s.rates);
  const favorited = useLobby((s) => s.favoriteIds.includes(car.id));
  const failed = useLobby((s) => s.load[car.slug]?.status === "error");
  const paint = useLobby((s) => s.paint[car.slug]);
  const actions = useHallActions();
  const heading = useRef<HTMLHeadingElement>(null);
  const specs = useSpecRows(car);

  const name = `${carTitle(car)} ${car.year}`;
  const { main, approxAmount } = lobbyPrice(
    car.priceVnd,
    currency,
    rates,
    locale,
  );
  const badge = statusBadge(car.status);

  // Each car the panel opens on takes the focus to its heading.
  useEffect(() => {
    heading.current?.focus();
  }, [car.slug]);

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={CAR_PANEL_HEADING_ID}
      data-testid="lobby-car-panel"
      className="bg-background text-foreground absolute inset-x-0 bottom-0 z-30 flex h-[55svh] flex-col gap-4 overflow-y-auto rounded-t-2xl border p-5 shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none md:inset-x-auto md:top-16 md:right-[max(2.5rem,calc(50%-40rem))] md:bottom-4 md:h-auto md:w-[380px] md:rounded-2xl max-md:starting:translate-y-full md:starting:translate-x-[calc(100%+1rem)]"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 self-start"
        onClick={() => actions.close()}
      >
        <IconChevronLeft aria-hidden="true" />
        {t("back")}
      </Button>

      {car.thumbnailUrl ? (
        <Image
          src={car.thumbnailUrl}
          alt=""
          width={340}
          height={191}
          unoptimized
          // On phones the 3D car itself stands right above the sheet.
          className={cn(
            "bg-muted aspect-video w-full shrink-0 rounded-lg object-cover",
            car.glbUrl && !failed && "max-md:hidden",
          )}
        />
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <h2
          ref={heading}
          id={CAR_PANEL_HEADING_ID}
          tabIndex={-1}
          className="text-xl font-semibold tracking-tight outline-none"
        >
          {name}
        </h2>
        <Suspense fallback={<FavoritePlaceholder />}>
          <FavoriteButton
            carId={car.id}
            favorited={favorited}
            name={name}
            next={getPathname({ href: `/cars/${car.slug}`, locale })}
          />
        </Suspense>
      </div>

      <p className="flex flex-col">
        <span className="text-lg font-semibold">{main}</span>
        {approxAmount ? (
          <span className="text-muted-foreground text-sm">
            {tCurrency("approx", { amount: approxAmount })}
          </span>
        ) : null}
      </p>

      {badge ? (
        <p
          role="status"
          className="bg-muted rounded-lg px-4 py-3 text-sm font-medium"
        >
          {tStatus(badge)}
        </p>
      ) : null}

      {failed ? (
        <p className="text-destructive text-sm">{t("modelError")}</p>
      ) : null}

      <Paints car={car} />

      {specs.length > 0 ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {specs.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-auto flex flex-col gap-2">
        <CompareToggle slug={car.slug} name={name} link className="pl-3" />
        {car.glbUrl ? (
          <Link
            href={`/cars/${car.slug}/3d${paint ? `?paint=${paint}` : ""}`}
            transitionTypes={["room"]}
            className={buttonVariants({ className: "w-full" })}
          >
            {tCar("view3d")}
          </Link>
        ) : null}
        <Link
          href={`/cars/${car.slug}`}
          className={buttonVariants({
            variant: car.glbUrl ? "outline" : "default",
            className: "w-full",
          })}
        >
          {t("details")}
        </Link>
      </div>
    </section>
  );
}
