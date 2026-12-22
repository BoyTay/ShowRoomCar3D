import type { Locale } from "@/i18n/routing";
import {
  convertFromVnd,
  formatMoney,
  type Currency,
  type ForeignCurrency,
} from "@/lib/money";

/** Price label for the lobby: the real VND price plus an optional approximate foreign amount. */
export function lobbyPrice(
  vnd: number,
  currency: Currency,
  rates: Partial<Record<ForeignCurrency, number>>,
  locale: Locale,
): { main: string; approxAmount: string | null } {
  const main = formatMoney(vnd, "VND", locale);
  if (currency === "VND") return { main, approxAmount: null };
  const rate = rates[currency];
  if (rate === undefined) return { main, approxAmount: null };
  return {
    main,
    approxAmount: formatMoney(convertFromVnd(vnd, rate), currency, locale),
  };
}
