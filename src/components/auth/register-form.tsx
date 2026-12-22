"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { type FormState, registerAction } from "@/app/[locale]/(auth)/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";

const idle: FormState = { status: "idle" };

export function RegisterForm() {
  const t = useTranslations("Auth");
  const [state, action, pending] = useActionState(registerAction, idle);

  if (state.status === "success") {
    return <FormAlert tone="success">{t("register.checkEmail")}</FormAlert>;
  }

  return (
    <>
      <form action={action} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="fullName">{t("fullName")}</Label>
          <Input
            id="fullName"
            name="fullName"
            autoComplete="name"
            required
            maxLength={100}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">{t("password")}</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
          />
        </div>
        <label className="flex items-start gap-2.5 text-sm">
          <Checkbox name="acceptTerms" required />
          <span>
            {t.rich("register.acceptTerms", {
              terms: (chunks) => (
                <Link href="/terms" className="underline" target="_blank">
                  {chunks}
                </Link>
              ),
              privacy: (chunks) => (
                <Link href="/privacy" className="underline" target="_blank">
                  {chunks}
                </Link>
              ),
            })}
          </span>
        </label>
        {state.status === "error" ? (
          <FormAlert tone="error">{t(`errors.${state.error}`)}</FormAlert>
        ) : null}
        <Button type="submit" loading={pending}>
          {t("register.submit")}
        </Button>
      </form>
      <p className="text-center text-sm">
        {t("register.haveAccount")}{" "}
        <Link href="/login" className="underline">
          {t("register.login")}
        </Link>
      </p>
    </>
  );
}
