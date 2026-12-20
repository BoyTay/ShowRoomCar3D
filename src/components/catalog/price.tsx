import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { getCurrency } from "@/lib/currency";
import { convertFromVnd, formatMoney } from "@/lib/money";
import { getRequestRates } from "@/lib/rates/display";

/**
 * Prices are stored and shown in VND. A chosen foreign currency only adds a
 * small "approx." line, and only while the stored rate is fresh (FR-72, FR-73).
 * Reads the currency cookie: render inside <Suspense>.
 */
export async function Price({ vnd }: { vnd: number }) {
  const [currency, locale] = await Promise.all([getCurrency(), getLocale()]);
  const main = formatMoney(vnd, "VND", locale as Locale);

  let approx: string | null = null;
  if (currency !== "VND") {
    const { rates } = await getRequestRates();
    const rate = rates[currency];
    if (rate !== undefined) {
      const t = await getTranslations("Currency");
      approx = t("approx", {
        amount: formatMoney(
          convertFromVnd(vnd, rate),
          currency,
          locale as Locale,
        ),
      });
    }
  }

  return (
    <span className="inline-flex flex-col">
      <span className="font-semibold">{main}</span>
      {approx ? (
        <span className="text-muted-foreground text-xs">{approx}</span>
      ) : null}
    </span>
  );
}
