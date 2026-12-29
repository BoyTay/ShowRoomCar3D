"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { changePassword } from "@/app/[locale]/account/profile/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";

type Result = ActionResult<
  "invalid" | "unauthenticated" | "weak_password" | "too_fast"
>;

export function PasswordForm() {
  const t = useTranslations("Account");
  const tAuth = useTranslations("Auth");
  const [result, setResult] = useState<Result | null>(null);
  const [mismatch, setMismatch] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const password = String(data.get("password") ?? "");
        const confirm = String(data.get("confirm") ?? "");
        setResult(null);
        setMismatch(password !== confirm);
        if (password !== confirm) return;
        startTransition(async () => {
          const res = await changePassword({ password, confirm });
          setResult(res);
          if (res.ok) form.reset();
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-password">{t("password.new")}</Label>
        <Input
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm-password">{t("password.confirm")}</Label>
        <Input
          id="confirm-password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
        />
      </div>
      {mismatch ? (
        <FormAlert tone="error">{tAuth("errors.passwordMismatch")}</FormAlert>
      ) : null}
      {result ? (
        <FormAlert tone={result.ok ? "success" : "error"}>
          {result.ok ? t("password.saved") : t(`errors.${result.error}`)}
        </FormAlert>
      ) : null}
      <Button type="submit" loading={pending} className="self-start">
        {t("password.save")}
      </Button>
    </form>
  );
}
