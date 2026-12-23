"use client";

import { useTranslations } from "next-intl";
import { startTransition, useOptimistic } from "react";
import { setCarPublished } from "@/app/[locale]/admin/cars/actions";
import { SWITCH_CLASS } from "@/components/setting-switch";
import { useToast } from "./toaster";

/** Shows a car to customers or hides it, at once and with a way back. */
export function PublishSwitch({
  carId,
  name,
  published,
}: {
  carId: string;
  name: string;
  published: boolean;
}) {
  const t = useTranslations("AdminCars");
  const tc = useTranslations("AdminCatalog.common");
  const say = useToast();
  const [on, setOn] = useOptimistic(published);

  // The one from React: undo may come after the list has dropped this row.
  const set = (to: boolean, undoing: boolean) =>
    startTransition(async () => {
      setOn(to);
      const res = await setCarPublished({ carId, published: to });
      if (res && !res.ok)
        say({ error: true, text: `${name}: ${tc(`errors.${res.error}`)}` });
      else if (undoing) say({ text: t("list.undone") });
      else
        say({
          text: t(to ? "list.nowShown" : "list.nowHidden", { name }),
          undo: () => set(!to, true),
        });
    });

  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9375rem] whitespace-nowrap">
      <input
        type="checkbox"
        role="switch"
        checked={on}
        aria-label={t("list.showCar", { name })}
        onChange={(e) => set(e.currentTarget.checked, false)}
        className={SWITCH_CLASS}
      />
      <span aria-hidden="true" className="min-w-9">
        {t(on ? "list.on" : "list.off")}
      </span>
    </label>
  );
}
