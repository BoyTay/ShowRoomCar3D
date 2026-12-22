"use client";

import { useTranslations } from "next-intl";
import { startTransition, useState } from "react";
import { setCurrency } from "@/app/[locale]/currency-actions";
import { DISPLAY_CURRENCIES, type Currency } from "@/lib/money";
import { buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

/**
 * Display-currency picker. With JavaScript, choosing a value calls the Server
 * Action at once. Without it, the form posts to the same action through the
 * submit button that is only rendered inside <noscript>.
 */
export function CurrencySwitcher({
  current,
  disabled = false,
}: {
  current: Currency;
  disabled?: boolean;
}) {
  const t = useTranslations("Currency");
  const [shown, setShown] = useState(current);
  return (
    <form action={setCurrency} className="flex items-center gap-2 text-sm">
      <label className="flex items-center gap-2">
        <span className="sr-only">{t("label")}</span>
        <Select
          name="currency"
          className="lg:text-muted-foreground lg:hover:text-foreground w-auto text-[0.9375rem] lg:border-transparent lg:bg-transparent"
          value={shown}
          disabled={disabled}
          onChange={(e) => {
            // Calling the action directly (not via form submit) avoids React
            // resetting the select to its initial value after the action.
            setShown(e.currentTarget.value as Currency);
            const data = new FormData(e.currentTarget.form ?? undefined);
            startTransition(() => setCurrency(data));
          }}
        >
          {DISPLAY_CURRENCIES.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </Select>
      </label>
      <noscript>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {t("apply")}
        </button>
      </noscript>
    </form>
  );
}
