import { useTranslations } from "next-intl";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  const t = useTranslations("Auth.register");
  return (
    <AuthCard title={t("title")}>
      <RegisterForm />
    </AuthCard>
  );
}
