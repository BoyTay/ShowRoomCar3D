"use client";

import { IconCar, IconCheck, IconPlus, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { placeInHall } from "@/app/[locale]/admin/hall/actions";
import {
  type HallMove,
  type HallPlaces,
  moveInHall,
  spotOfCar,
  type StockCar,
  undoMove,
} from "@/lib/admin/stock";
import { floorOf, SPOT_IDS, type SpotId, spotOf } from "@/lib/lobby/spots";
import { cn } from "@/lib/utils";
import { FloorPlan } from "./hall-outline";
import { PageHead } from "./parts";
import { Thumb } from "./thumb";
import { useToast } from "./toaster";

type HallCar = Pick<
  StockCar,
  "id" | "name" | "year" | "cover" | "published" | "spot"
>;

/**
 * Both floors from above and, beside them, the cars for the place picked on
 * them. A car moves as soon as it is pressed; every move can be taken back.
 */
export function HallPlan({ cars }: { cars: HallCar[] }) {
  const t = useTranslations("AdminHall");
  const tSlot = useTranslations("AdminCars.slot");
  const tc = useTranslations("AdminCatalog.common");
  const say = useToast();
  const saved: HallPlaces = Object.fromEntries(
    cars.flatMap((c) => (c.spot ? [[c.spot, c.id]] : [])),
  );
  const [hall, show] = useOptimistic(saved, moveInHall);
  const [picked, setPicked] = useState<SpotId>(
    // The first empty place, in the order visitors notice them.
    () => SPOT_IDS.find((id) => !saved[id]) ?? "T1",
  );
  const panel = useRef<HTMLElement>(null);

  const byId = new Map(cars.map((c) => [c.id, c]));
  const on = (spot: SpotId) => byId.get(hall[spot] ?? "");
  const used = Object.keys(hall).length;
  const current = on(picked);

  function move(from: HallPlaces, to: HallMove, undoing: boolean) {
    const was = byId.get(from[to.spot] ?? "");
    const car = byId.get(to.carId ?? "");
    if (was?.id === car?.id) return;
    const back = undoMove(from, to);
    const after = moveInHall(from, to);
    const traded = car && was && spotOfCar(from, car.id);
    startTransition(async () => {
      show(to);
      const res = await placeInHall({ ...to, was: was?.id ?? null });
      if (res && !res.ok) say({ error: true, text: tc(`errors.${res.error}`) });
      else if (undoing) say({ text: t("undone") });
      else
        say({
          text: !car
            ? t("emptied", { spot: to.spot })
            : traded
              ? t("traded", { car: car.name, other: was.name })
              : was
                ? t("replaced", {
                    car: car.name,
                    spot: to.spot,
                    other: was.name,
                  })
                : t("placed", { car: car.name, spot: to.spot }),
          undo: () => move(after, back, true),
        });
    });
  }

  function pick(spot: SpotId) {
    setPicked(spot);
    // Below this width the cars are under the plans, out of sight.
    if (matchMedia("(width < 80rem)").matches)
      panel.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
  }

  const option =
    "hover:bg-muted aria-pressed:bg-border flex w-full cursor-pointer items-center gap-3 rounded-md p-2 text-left outline-offset-[-2px] transition-colors";

  return (
    <>
      <PageHead title={t("title")}>
        {t("summary", { used, free: SPOT_IDS.length - used })}{" "}
        <Link
          href="/"
          prefetch={false}
          className="underline underline-offset-4"
        >
          {t("see")}
        </Link>
      </PageHead>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21.5rem]">
        <div className="grid gap-6">
          {([1, 2] as const).map((floor) => (
            <section key={floor} aria-labelledby={`floor-${floor}`}>
              <h2 id={`floor-${floor}`} className="mb-2.5 text-lg">
                {tSlot(`floor${floor}`)}
              </h2>
              <FloorPlan floor={floor}>
                {({ id }) => {
                  const car = on(id);
                  return (
                    <button
                      type="button"
                      data-spot={id}
                      aria-pressed={id === picked}
                      aria-label={
                        car
                          ? tSlot("takenSpot", { spot: id, car: car.name })
                          : tSlot("freeSpot", { spot: id })
                      }
                      onClick={() => pick(id)}
                      className="group mx-auto grid w-[68%] min-w-11 cursor-pointer justify-items-center gap-1 rounded-md"
                    >
                      <span
                        className={cn(
                          "bg-background group-hover:border-foreground group-aria-pressed:border-foreground group-aria-pressed:ring-selected text-muted-foreground relative grid aspect-3/2 min-h-9 w-full place-items-center overflow-hidden rounded-md border transition-[border-color,box-shadow] group-aria-pressed:ring-3 [&_svg]:size-5",
                          car
                            ? "border-input"
                            : "border-foreground/50 border-dashed",
                        )}
                      >
                        {car?.cover ? (
                          <Image
                            src={car.cover}
                            alt=""
                            width={160}
                            height={107}
                            unoptimized
                            className="size-full object-cover"
                          />
                        ) : car ? (
                          <IconCar aria-hidden="true" />
                        ) : (
                          <IconPlus aria-hidden="true" />
                        )}
                      </span>
                      <span className="bg-card px-1 text-sm leading-none font-semibold">
                        {id}
                      </span>
                    </button>
                  );
                }}
              </FloorPlan>
            </section>
          ))}
        </div>

        <section
          ref={panel}
          aria-labelledby="hall-pick"
          className="scroll-mt-20 rounded-lg border xl:sticky xl:top-22"
        >
          <div className="border-b px-4 py-3">
            <h2 id="hall-pick" className="text-lg">
              {t("spot", { spot: picked })}
            </h2>
            <p className="text-muted-foreground text-[0.9375rem]">
              {tSlot(`floor${floorOf(spotOf(picked))}`)}
            </p>
          </div>
          <ul className="grid gap-0.5 p-1.5 sm:max-xl:grid-cols-2 xl:max-h-[calc(100dvh-14rem)] xl:overflow-y-auto">
            {cars.map((car) => {
              const at = spotOfCar(hall, car.id);
              const here = at === picked;
              return (
                <li key={car.id}>
                  <button
                    type="button"
                    aria-pressed={here}
                    onClick={() =>
                      move(hall, { spot: picked, carId: car.id }, false)
                    }
                    className={option}
                  >
                    <Thumb src={car.cover} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{car.name}</span>
                      <span className="text-muted-foreground block text-sm">
                        {here
                          ? t("here")
                          : at
                            ? t("at", { spot: at })
                            : t("nowhere")}
                        {car.published ? null : `, ${t("hidden")}`}
                      </span>
                    </span>
                    {here ? <IconCheck aria-hidden="true" /> : null}
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                aria-pressed={!current}
                onClick={() => move(hall, { spot: picked, carId: null }, false)}
                className={option}
              >
                <Thumb src={null} icon={<IconX />} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{t("empty")}</span>
                  <span className="text-muted-foreground block text-sm">
                    {t("emptyHint")}
                  </span>
                </span>
                {current ? null : <IconCheck aria-hidden="true" />}
              </button>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
