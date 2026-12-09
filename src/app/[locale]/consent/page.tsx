import { useTranslations } from "next-intl";
import { acceptTermsAction } from "@/app/[locale]/(auth)/actions";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

// Shown once to users who signed up without the consent checkbox (e.g. Google) or
// whose consent predates CURRENT_TERMS_VERSION (NFR-14).
export default function ConsentPage() {
  const t = useTranslations();
  return (
    <AuthCard
      title={t("Auth.consent.title")}
      description={t("Auth.consent.description")}
    >
      <ul className="list-inside list-disc text-sm">
        <li>
          <Link href="/terms" className="underline" target="_blank">
            {t("Legal.terms.title")}
          </Link>
        </li>
        <li>
          <Link href="/privacy" className="underline" target="_blank">
            {t("Legal.privacy.title")}
          </Link>
        </li>
      </ul>
      <form action={acceptTermsAction}>
        <Button type="submit" className="w-full">
          {t("Auth.consent.submit")}
        </Button>
      </form>
    </AuthCard>
  );
}
