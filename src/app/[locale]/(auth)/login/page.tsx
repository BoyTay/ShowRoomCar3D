import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";

export default function LoginPage() {
  const t = useTranslations("Auth.login");
  return (
    <AuthCard title={t("title")}>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
