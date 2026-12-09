"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { updateProfile } from "@/app/[locale]/account/profile/actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { routing } from "@/i18n/routing";
import type { ActionResult } from "@/lib/action-result";

type Result = ActionResult<"invalid" | "unauthenticated">;

export function ProfileForm({
  email,
  fullName,
  phone,
  locale,
}: {
  email: string;
  fullName: string;
  phone: string;
  locale: string;
}) {
  const t = useTranslations("Account");
  const tLang = useTranslations("LocaleSwitcher");
  const [result, setResult] = useState<Result | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      setResult(
        await updateProfile({
          fullName: String(formData.get("fullName") ?? ""),
          phone: String(formData.get("phone") ?? ""),
          locale: String(formData.get("locale") ?? ""),
        }),
      );
    });
  }

  return (
    // onSubmit + preventDefault keeps what was typed (a form action would reset the fields).
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t("profile.email")}</Label>
        <Input id="email" value={email} disabled readOnly />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="fullName">{t("profile.fullName")}</Label>
        <Input
          id="fullName"
          name="fullName"
          defaultValue={fullName}
          autoComplete="name"
          required
          maxLength={100}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">{t("profile.phone")}</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          defaultValue={phone}
          autoComplete="tel"
          pattern="\+?[0-9]{9,15}"
          aria-describedby="phone-hint"
        />
        <p id="phone-hint" className="text-muted-foreground text-xs">
          {t("profile.phoneHint")}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="locale">{t("profile.locale")}</Label>
        <select
          id="locale"
          name="locale"
          defaultValue={locale}
          className="border-input h-9 rounded-md border bg-transparent px-3 text-sm"
        >
          {routing.locales.map((l) => (
            <option key={l} value={l}>
              {tLang(l)}
            </option>
          ))}
        </select>
      </div>
      {result ? (
        <FormAlert tone={result.ok ? "success" : "error"}>
          {result.ok ? t("profile.saved") : t(`errors.${result.error}`)}
        </FormAlert>
      ) : null}
      <Button type="submit" disabled={pending} className="self-start">
        {t("profile.save")}
      </Button>
    </form>
  );
}
