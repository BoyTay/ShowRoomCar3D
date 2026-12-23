"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { type CarFormState, saveSpot } from "@/app/[locale]/admin/cars/actions";
import { Button } from "@/components/ui/button";
import type { SpotId } from "@/lib/lobby/spots";
import { cn } from "@/lib/utils";
import { SaveStatus } from "./catalog-fields";
import { FloorPlan } from "./hall-outline";

/** A taken place and the car on it. */
type Taken = { spot: SpotId; carId: string; name: string };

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
            <FloorPlan floor={floor}>
              {(spot) => {
                const car = taken(spot.id);
                const here = own === spot.id;
                return (
                  <label className="relative grid">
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
              }}
            </FloorPlan>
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
