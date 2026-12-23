import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { floorOf, SPOTS, type Floor, type Spot } from "@/lib/lobby/spots";

/** The stairs, on both sides. */
const STAIRS = ["left-[29.4%]", "right-[29.4%]"];
/** The building's outline in metres (see lobby/facade/materials.ts). */
const WIDTH = 36;
const DEPTH = 24;

/**
 * One floor of the hall seen from above, the glass front at the bottom, with
 * `children` drawn on each place for a car.
 */
export function FloorPlan({
  floor,
  children,
}: {
  floor: Floor;
  children: (spot: Spot) => ReactNode;
}) {
  return (
    <div className="border-foreground/70 bg-card relative aspect-6/5 rounded-lg border-2 border-b-4 border-b-(--selected) sm:aspect-3/2">
      <Outline floor={floor} />
      {SPOTS.filter((s) => floorOf(s) === floor).map((spot) => (
        <div
          key={spot.id}
          style={{
            left: `${50 + (spot.x / WIDTH) * 100}%`,
            top: `${(1 + spot.z / DEPTH) * 100}%`,
          }}
          className="absolute w-[22%] -translate-x-1/2 -translate-y-1/2"
        >
          {children(spot)}
        </div>
      ))}
    </div>
  );
}

/** Stairs, desk and the open middle, to find one's way on the plan. */
function Outline({ floor }: { floor: Floor }) {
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
