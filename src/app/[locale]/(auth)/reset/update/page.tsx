import { useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { UpdatePasswordForm } from "@/components/auth/reset-forms";

// Reached from the recovery email link; the proxy requires a session here.
export default function UpdatePasswordPage() {
  const t = useTranslations("Auth.update");
  return (
    <AuthCard title={t("title")}>
      <UpdatePasswordForm />
    </AuthCard>
  );
}
