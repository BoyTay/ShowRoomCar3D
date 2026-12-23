"use client";

import { useLocale, useTranslations } from "next-intl";
import { PaintSample } from "@/components/paint-sample";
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
                <PaintSample
                  key={option.id}
                  group={`room-${group.type}`}
                  id={option.id}
                  name={option.name}
                  price={delta(option.priceDelta)}
                  hex={option.hex}
                  checked={option.id === selection[group.type]}
                  onChoose={(id) => onChoose(group.type, id)}
                />
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
