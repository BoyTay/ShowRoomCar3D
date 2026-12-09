import { useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetRequestForm } from "@/components/auth/reset-forms";

export default function ResetPage() {
  const t = useTranslations("Auth.reset");
  return (
    <AuthCard title={t("title")} description={t("description")}>
      <ResetRequestForm />
    </AuthCard>
  );
}
