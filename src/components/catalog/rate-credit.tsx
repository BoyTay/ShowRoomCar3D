import { getFormatter, getTranslations } from "next-intl/server";
import { getCurrency } from "@/lib/currency";
import { getRequestRates } from "@/lib/rates/display";

/**
 * Rate timestamp and the required attribution, shown only while a foreign
 * currency is selected and a fresh rate exists. Render inside <Suspense>.
 */
export async function RateCredit() {
  const currency = await getCurrency();
  if (currency === "VND") return null;
  const { rates, fetchedAt } = await getRequestRates();
  if (rates[currency] === undefined || !fetchedAt) return null;

  const [t, format] = await Promise.all([
    getTranslations("Currency"),
    getFormatter(),
  ]);
  return (
    <p className="text-muted-foreground text-xs">
      {t.rich("rateCredit", {
        time: format.dateTime(new Date(fetchedAt), {
          dateStyle: "medium",
          timeStyle: "short",
        }),
        link: (chunks) => (
          <a
            href="https://www.exchangerate-api.com"
            className="underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            {chunks}
          </a>
        ),
      })}
    </p>
  );
}
