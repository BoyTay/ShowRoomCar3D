import type { Locale } from "@/i18n/routing";

export type Currency = "VND" | "USD" | "EUR";

export const DISPLAY_CURRENCIES: readonly Currency[] = ["VND", "USD", "EUR"];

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
