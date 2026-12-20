import { cookies } from "next/headers";
import { DISPLAY_CURRENCIES, type Currency } from "@/lib/money";

export const CURRENCY_COOKIE = "currency";

/** Anything that is not exactly a supported code (case-sensitive) means VND. */
export function parseCurrency(value: string | undefined): Currency {
  return DISPLAY_CURRENCIES.find((code) => code === value) ?? "VND";
}

/** The visitor's chosen display currency. Reads request cookies: call inside <Suspense>. */
export async function getCurrency(): Promise<Currency> {
  const store = await cookies();
  return parseCurrency(store.get(CURRENCY_COOKIE)?.value);
}
