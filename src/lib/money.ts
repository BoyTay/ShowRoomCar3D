import type { Locale } from "@/i18n/routing";

export type Currency = "VND" | "USD" | "EUR";

export type ForeignCurrency = Exclude<Currency, "VND">;

/** The one list of foreign display currencies: rates, the cron job and the switcher derive from it. */
export const FOREIGN_CURRENCIES: readonly ForeignCurrency[] = ["USD", "EUR"];

export const DISPLAY_CURRENCIES: readonly Currency[] = [
  "VND",
  ...FOREIGN_CURRENCIES,
];

export function isForeignCurrency(value: unknown): value is ForeignCurrency {
  return (
    typeof value === "string" &&
    (FOREIGN_CURRENCIES as readonly string[]).includes(value)
  );
}

const INTL_LOCALE: Record<Locale, string> = { vi: "vi-VN", en: "en-US" };

/** Converts a VND amount with a "units of currency per 1 VND" rate. Does not round. */
export function convertFromVnd(vnd: number, ratePerVnd: number): number {
  return vnd * ratePerVnd;
}

/**
 * Formats a money amount for display. Every currency is rounded to whole units:
 * car prices are large and the foreign amounts are only an approximation.
 */
export function formatMoney(
  amount: number,
  currency: Currency,
  locale: Locale,
): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
