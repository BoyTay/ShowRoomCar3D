"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import {
  type FormState,
  googleAction,
  loginAction,
  resendConfirmationAction,
} from "@/app/[locale]/(auth)/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";

const idle: FormState = { status: "idle" };

export function LoginForm() {
  const t = useTranslations("Auth");
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const [state, action, pending] = useActionState(loginAction, idle);
  const [resent, resend, resending] = useActionState(
    resendConfirmationAction,
    idle,
  );

  const callbackFailed = params.get("error") === "callback";

  return (
    <>
      {callbackFailed ? (
        <FormAlert tone="error">{t("errors.callback")}</FormAlert>
      ) : null}

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input
            // React resets the form after each action; keep what was typed.
            key={state.status === "error" ? state.email : undefined}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.status === "error" ? state.email : undefined}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("password")}</Label>
            <Link
              href="/reset"
              className="text-muted-foreground -my-3 py-3 text-sm underline"
            >
              {t("login.forgot")}
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>
        {state.status === "error" ? (
          <FormAlert tone="error">{t(`errors.${state.error}`)}</FormAlert>
        ) : null}
        <Button type="submit" loading={pending}>
          {t("login.submit")}
        </Button>
      </form>

      {state.status === "error" && state.error === "emailNotConfirmed" ? (
        <form action={resend}>
          <input type="hidden" name="email" value={state.email ?? ""} />
          <Button
            type="submit"
            variant="outline"
            className="w-full"
            disabled={resending}
          >
            {t("login.resend")}
          </Button>
          {resent.status === "success" ? (
            <FormAlert tone="success">{t("login.resent")}</FormAlert>
          ) : null}
        </form>
      ) : null}

      <p className="text-muted-foreground text-center text-sm">
        {t("login.or")}
      </p>
      <form action={googleAction}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="outline" className="w-full">
          {t("login.google")}
        </Button>
      </form>

      <p className="text-center text-sm">
        {t("login.noAccount")}{" "}
        <Link href="/register" className="-my-3 inline-block py-3 underline">
          {t("login.register")}
        </Link>
      </p>
    </>
  );
}
