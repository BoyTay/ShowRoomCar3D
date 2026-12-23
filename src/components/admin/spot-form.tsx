"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { type CarFormState, saveSpot } from "@/app/[locale]/admin/cars/actions";
import { Button } from "@/components/ui/button";
import { floorOf, SPOTS, type Spot, type SpotId } from "@/lib/lobby/spots";
import { cn } from "@/lib/utils";
import { SaveStatus } from "./catalog-fields";

/** A taken place and the car on it. */
type Taken = { spot: SpotId; carId: string; name: string };

/** The stairs, on both sides. */
const STAIRS = ["left-[29.4%]", "right-[29.4%]"];
/** The building's outline in metres (see lobby/facade/materials.ts). */
const WIDTH = 36;
const DEPTH = 24;
/** From top left, the glass front at the bottom. */
const place = ({ x, z }: Pick<Spot, "x" | "z">) => ({
  left: `${50 + (x / WIDTH) * 100}%`,
  top: `${(1 + z / DEPTH) * 100}%`,
});

/**
 * Where a car stands in the hall: both floors seen from above, one radio per
 * place. A car with a place may take another car's, and the two trade.
 */
export function SpotForm({
  carId,
  places,
}: {
  carId: string;
  places: Taken[];
}) {
  const t = useTranslations("AdminCatalog.common");
  const tSlot = useTranslations("AdminCars.slot");
  const [state, action, pending] = useActionState<CarFormState, FormData>(
    saveSpot,
    null,
  );
  const own = places.find((p) => p.carId === carId)?.spot ?? "";
  const [picked, setPicked] = useState<SpotId | "">(own);
  const other = places.find((p) => p.spot === picked && p.carId !== carId);
  const taken = (id: SpotId) =>
    places.find((p) => p.spot === id && p.carId !== carId);
  const blocked = own === "" && places.length > 0;

  const radio = (value: SpotId | "", disabled: boolean) => ({
    type: "radio" as const,
    name: "spot",
    value,
    disabled,
    checked: picked === value,
    onChange: () => setPicked(value),
  });

  return (
    <form action={action} className="flex max-w-5xl flex-col gap-4">
      <input type="hidden" name="carId" value={carId} />
      <fieldset className="grid gap-5 lg:grid-cols-2">
        <legend className="sr-only">{tSlot("legend")}</legend>
        {([1, 2] as const).map((floor) => (
          <div key={floor}>
            <p className="mb-2 text-sm font-medium">{tSlot(`floor${floor}`)}</p>
            <div className="border-foreground/70 bg-card relative aspect-6/5 rounded-lg border-2 border-b-4 border-b-(--selected) sm:aspect-3/2">
              <Outline floor={floor} />
              {SPOTS.filter((s) => floorOf(s) === floor).map((spot) => {
                const car = taken(spot.id);
                const here = own === spot.id;
                return (
                  <label
                    key={spot.id}
                    style={place(spot)}
                    className="absolute grid w-[22%] -translate-x-1/2 -translate-y-1/2"
                  >
                    <input
                      {...radio(spot.id, own === "" && !!car)}
                      aria-label={
                        car
                          ? tSlot("takenSpot", {
                              spot: spot.id,
                              car: car.name,
                            })
                          : tSlot("freeSpot", { spot: spot.id })
                      }
                      className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    />
                    <span
                      className={cn(
                        "bg-background peer-hover:border-foreground peer-checked:border-selected peer-checked:bg-selected peer-checked:text-selected-foreground peer-focus-visible:outline-ring grid min-h-11 content-center rounded-md border px-1 text-center text-xs leading-tight transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:border-dashed",
                        car ? "border-input" : "border-foreground/50",
                      )}
                    >
                      <b className="text-sm font-semibold">{spot.id}</b>
                      <span className="truncate">
                        {car?.name ?? tSlot(here ? "current" : "free")}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm lg:col-span-2">
          <input {...radio("", false)} className="accent-selected size-4" />
          {tSlot("none")}
        </label>
      </fieldset>
      <p aria-live="polite" className="text-muted-foreground max-w-2xl text-sm">
        {other && own
          ? tSlot("swap", { car: other.name, spot: own })
          : tSlot(blocked ? "full" : "hint")}
      </p>
      <SaveStatus state={state} success={t("saved")} />
      <Button type="submit" loading={pending} className="self-start">
        {t("save")}
      </Button>
    </form>
  );
}

/** Stairs, desk and the open middle, to find one's way on the plan. */
function Outline({ floor }: { floor: 1 | 2 }) {
  const t = useTranslations("AdminCars.slot");
  const part =
    "text-muted-foreground absolute grid place-items-center text-xs select-none";
  if (floor === 2)
    return (
      <div
        aria-hidden="true"
        className={`${part} border-input inset-x-[29%] top-[21%] bottom-0 border border-b-0 border-dashed`}
      >
        {t("void")}
      </div>
    );
  return (
    <div aria-hidden="true">
      {STAIRS.map((side) => (
        <div
          key={side}
          className={`${side} border-input absolute top-[19%] h-[26%] w-[4.4%] border bg-[repeating-linear-gradient(var(--input)_0_1px,transparent_1px_6px)]`}
        />
      ))}
      <div className={`${part} bg-muted inset-x-[41%] top-[8%] h-[10%]`}>
        {t("desk")}
      </div>
      <div className={`${part} inset-x-[38%] bottom-1`}>{t("entrance")}</div>
    </div>
  );
}
