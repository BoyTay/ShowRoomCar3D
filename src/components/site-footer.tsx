import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { RateCredit } from "@/components/catalog/rate-credit";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-6 text-sm">
        <p className="text-muted-foreground">{t("disclaimer")}</p>
        <nav className="flex gap-4" aria-label={t("legal")}>
          <Link href="/terms" className="underline">
            {t("terms")}
          </Link>
          <Link href="/privacy" className="underline">
            {t("privacy")}
          </Link>
        </nav>
        <Suspense>
          <RateCredit />
        </Suspense>
      </div>
    </footer>
  );
}
