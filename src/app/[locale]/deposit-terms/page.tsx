import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Notice } from "@/components/ui/notice";
import { routing } from "@/i18n/routing";
import { formatPercent } from "@/lib/orders/format";
import { getDepositSettings } from "@/lib/orders/queries";

const SECTIONS = ["amount", "hold", "cancel", "refund", "showroom"] as const;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/deposit-terms">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "DepositTerms" });
  return { title: t("title") };
}

export default async function DepositTermsPage() {
  const [t, locale, { rate, holdMinutes }] = await Promise.all([
    getTranslations("DepositTerms"),
    getLocale(),
    getDepositSettings(),
  ]);
  const values = { percent: formatPercent(rate, locale), minutes: holdMinutes };
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-7 px-5 py-10">
      <h1 className="text-3xl font-semibold">{t("title")}</h1>
      <Notice tone="warning">{t("sandbox")}</Notice>
      {SECTIONS.map((key) => (
        <section key={key} className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">{t(`${key}.title`)}</h2>
          <p className="leading-7">{t(`${key}.body`, values)}</p>
        </section>
      ))}
    </main>
  );
}
