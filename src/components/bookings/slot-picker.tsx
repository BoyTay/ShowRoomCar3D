"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Locale } from "@/i18n/routing";
import { formatHour, formatShortDay } from "@/lib/bookings/format";
import type { SlotDay } from "@/lib/bookings/slots";
import { cn } from "@/lib/utils";

const CELL =
  "peer-hover:border-foreground/60 peer-checked:bg-primary peer-checked:border-primary peer-checked:text-primary-foreground peer-focus-visible:outline-ring peer-disabled:text-muted-foreground peer-disabled:bg-muted peer-disabled:border-transparent peer-disabled:line-through border-input grid min-h-11 place-items-center rounded-lg border px-1 text-center text-[0.9375rem] font-medium tabular-nums transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2";
const RADIO =
  "peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed";

/** A day, then a free hour on it: native radios, the hour in the field "start". */
export function SlotPicker({
  days,
  taken,
  onChange,
}: {
  days: SlotDay[];
  /** Starts already given away, as in `days`. */
  taken: string[];
  onChange?: (start: string) => void;
}) {
  const t = useTranslations("Bookings.picker");
  const locale = useLocale() as Locale;
  const id = useId();
  const gone = new Set(taken);
  const open = days.filter(({ slots }) => slots.some((s) => !gone.has(s)));
  const [picked, setPicked] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const day = open.find(({ date }) => date === picked) ?? open[0];
  if (!day) return <p>{t("full")}</p>;

  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-[0.9375rem] font-medium">
          {t("day")}
        </legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {days.map(({ date, slots }) => {
            const label = formatShortDay(slots[0]!, locale);
            return (
              <label key={date} className="relative grid">
                <input
                  type="radio"
                  name={`${id}-day`}
                  value={date}
                  checked={date === day.date}
                  disabled={!open.some((d) => d.date === date)}
                  onChange={() => {
                    setPicked(date);
                    setStart(null);
                    onChange?.("");
                  }}
                  className={RADIO}
                />
                <span className={cn(CELL, "py-1.5 leading-tight")}>
                  <span>
                    <span className="block text-[0.8125rem] font-normal">
                      {label.weekday}
                    </span>{" "}
                    {label.day}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-[0.9375rem] font-medium">
          {t("hour")}
        </legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {day.slots.map((slot) => (
            <label key={slot} className="relative grid">
              <input
                type="radio"
                name="start"
                value={slot}
                required
                checked={slot === start && !gone.has(slot)}
                disabled={gone.has(slot)}
                onChange={() => {
                  setStart(slot);
                  onChange?.(slot);
                }}
                className={RADIO}
              />
              <span className={CELL}>
                <span>
                  {formatHour(slot)}
                  {gone.has(slot) ? (
                    <span className="sr-only"> {t("taken")}</span>
                  ) : null}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
