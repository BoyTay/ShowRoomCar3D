"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useId } from "react";
import { saveDepositSettings } from "@/app/[locale]/admin/orders/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { useToast } from "./toaster";

/** The deposit's share of the price, its ceiling and how long a car is held. Admins only. */
export function DepositSettings({
  percent,
  max,
  minutes,
}: {
  percent: number;
  /** In millions of VND. */
  max: number;
  minutes: number;
}) {
  const t = useTranslations("AdminOrders");
  const say = useToast();
  const id = useId();
  const [state, action, pending] = useActionState(saveDepositSettings, null);

  useEffect(() => {
    if (state?.ok) say({ text: t("settings.saved") });
  }, [state, say, t]);

  const fields = [
    { name: "percent", value: percent, min: 1, max: 50 },
    { name: "max", value: max, min: 1, max: 1000 },
    { name: "minutes", value: minutes, min: 5, max: 60 },
  ] as const;
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-4 rounded-lg border p-4 lg:p-5"
    >
      <div>
        <h2 id={`${id}-title`} className="text-lg">
          {t("settings.title")}
        </h2>
        <p className="text-muted-foreground text-[0.9375rem]">
          {t("settings.text")}
        </p>
      </div>
      <form action={action} className="flex flex-wrap items-end gap-4">
        {fields.map(({ name, value, min, max }) => (
          <div key={name} className="flex w-full flex-col gap-2 sm:w-56">
            <Label htmlFor={`${id}-${name}`}>{t(`settings.${name}`)}</Label>
            <Input
              // A saved value is the new starting point.
              key={value}
              id={`${id}-${name}`}
              name={name}
              type="number"
              inputMode="numeric"
              required
              min={min}
              max={max}
              step={1}
              defaultValue={value}
              aria-describedby={`${id}-${name}-hint`}
            />
            <span
              id={`${id}-${name}-hint`}
              className="text-muted-foreground text-sm"
            >
              {t(`settings.${name}Hint`)}
            </span>
          </div>
        ))}
        <Button type="submit" loading={pending} className="sm:mb-7">
          {t("settings.save")}
        </Button>
      </form>
      {state && !state.ok ? (
        <Notice tone="error" role="alert">
          {t(
            state.error === "invalid"
              ? "settings.invalid"
              : `errors.${state.error}`,
          )}
        </Notice>
      ) : null}
    </section>
  );
}
