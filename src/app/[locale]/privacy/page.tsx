import { useTranslations } from "next-intl";

export default function PrivacyPage() {
  const t = useTranslations("Legal");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold">{t("privacy.title")}</h1>
      <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
        {t("draft")}
      </p>
      <p className="leading-7">{t("privacy.body")}</p>
    </main>
  );
}
