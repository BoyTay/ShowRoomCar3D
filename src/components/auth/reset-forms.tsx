"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  type FormState,
  resetRequestAction,
  updatePasswordAction,
} from "@/app/[locale]/(auth)/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";

const idle: FormState = { status: "idle" };

export function ResetRequestForm() {
  const t = useTranslations("Auth");
  const [state, action, pending] = useActionState(resetRequestAction, idle);

  return (
    <>
      {state.status === "success" ? (
        <FormAlert tone="success">{t("reset.sent")}</FormAlert>
      ) : (
        <form action={action} className="flex flex-col gap-4">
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
          {state.status === "error" ? (
            <FormAlert tone="error">{t(`errors.${state.error}`)}</FormAlert>
          ) : null}
          <Button type="submit" disabled={pending}>
            {t("reset.submit")}
          </Button>
        </form>
      )}
      <Link href="/login" className="text-center text-sm underline">
        {t("reset.back")}
      </Link>
    </>
  );
}

export function UpdatePasswordForm() {
  const t = useTranslations("Auth");
  const [state, action, pending] = useActionState(updatePasswordAction, idle);

  if (state.status === "success") {
    return (
      <>
        <FormAlert tone="success">{t("update.done")}</FormAlert>
        <Link href="/account/profile" className="text-center text-sm underline">
          {t("update.toAccount")}
        </Link>
      </>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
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
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">{t("confirmPassword")}</Label>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
        />
      </div>
      {state.status === "error" ? (
        <FormAlert tone="error">{t(`errors.${state.error}`)}</FormAlert>
      ) : null}
      <Button type="submit" disabled={pending}>
        {t("update.submit")}
      </Button>
    </form>
  );
}
