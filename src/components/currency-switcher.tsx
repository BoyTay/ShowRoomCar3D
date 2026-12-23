"use client";

import { useTranslations } from "next-intl";
import { startTransition, useOptimistic } from "react";
import { setCurrency } from "@/app/[locale]/currency-actions";
import { buttonVariants } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { DISPLAY_CURRENCIES, type Currency } from "@/lib/money";

const OPTIONS = DISPLAY_CURRENCIES.map((code) => ({
  value: code,
  label: code,
}));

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
  const [shown, setShown] = useOptimistic(current);
  return (
    <form action={setCurrency}>
      <Segmented
        name="currency"
        label={t("label")}
        value={shown}
        options={OPTIONS}
        disabled={disabled}
        onChange={(next) => {
          const data = new FormData();
          data.set("currency", next);
          startTransition(async () => {
            setShown(next);
            await setCurrency(data);
          });
        }}
      />
      {shown === "VND" ? null : (
        <p className="text-muted-foreground mt-2 text-sm">{t("note")}</p>
      )}
      <noscript>
        <button
          type="submit"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className: "mt-2",
          })}
        >
          {t("apply")}
        </button>
      </noscript>
    </form>
  );
}
