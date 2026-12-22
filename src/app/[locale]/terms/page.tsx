import { Notice } from "@/components/ui/notice";
import { useTranslations } from "next-intl";

export default function TermsPage() {
  const t = useTranslations("Legal");
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
      <h1 className="text-3xl font-semibold">{t("terms.title")}</h1>
      <Notice tone="warning">{t("draft")}</Notice>
      <p className="leading-7">{t("terms.body")}</p>
    </main>
  );
}
