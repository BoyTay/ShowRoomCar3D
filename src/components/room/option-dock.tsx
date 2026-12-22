"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import {
  chosenOption,
  type OptionGroup,
  type OptionType,
  type Selection,
} from "@/lib/configurator/options";
import { formatMoney } from "@/lib/money";

type Props = {
  groups: readonly OptionGroup[];
  selection: Selection;
  onChoose: (type: OptionType, id: string) => void;
};

/** Paint, wheel and interior samples: one radio group per part of the car. */
export function OptionDock({ groups, selection, onChoose }: Props) {
  const t = useTranslations("Room");
  const locale = useLocale() as Locale;
  const delta = (vnd: number) =>
    vnd > 0
      ? t("extra", { amount: formatMoney(vnd, "VND", locale) })
      : t("included");

  return (
    <div className="mx-auto flex w-full max-w-[85rem] flex-col gap-x-10 gap-y-2 px-5 py-3 md:flex-row md:flex-wrap lg:px-10">
      {groups.map((group) => {
        const chosen = chosenOption(group, selection);
        return (
          <fieldset key={group.type} className="min-w-0 md:flex-1">
            <legend className="mb-1.5 text-sm">
              <span className="text-muted-foreground">
                {t(`groups.${group.type}`)}
              </span>{" "}
              {chosen ? (
                <span className="font-medium">{chosen.name}</span>
              ) : null}
              {chosen ? (
                <span className="text-muted-foreground ml-2 text-xs md:ml-0 md:block">
                  {delta(chosen.priceDelta)}
                </span>
              ) : null}
            </legend>
            <div className="flex flex-wrap gap-2.5">
              {group.options.map((option) => (
                <label
                  key={option.id}
                  title={option.name}
                  className="relative block h-11 w-14 cursor-pointer lg:h-9"
                >
                  <input
                    type="radio"
                    name={`room-${group.type}`}
                    value={option.id}
                    checked={option.id === selection[group.type]}
                    onChange={() => onChoose(group.type, option.id)}
                    aria-label={`${option.name}, ${delta(option.priceDelta)}`}
                    className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
                  />
                  {/* A lacquered sample: the light band is what tells a gloss
                      black from the dark dock behind it. */}
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: option.hex ?? "#6b6e75" }}
                    className="ring-offset-background peer-checked:ring-selected block h-full w-full rounded-md border border-white/25 bg-[linear-gradient(160deg,rgb(255_255_255/0.38)_0%,rgb(255_255_255/0.05)_42%,rgb(0_0_0/0.28)_100%)] peer-checked:ring-2 peer-checked:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-white"
                  />
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
