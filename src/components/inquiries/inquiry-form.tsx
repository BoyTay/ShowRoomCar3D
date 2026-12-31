"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useActionState, useId, useState } from "react";
import {
  type InquiryField,
  type InquiryState,
  sendInquiry,
} from "@/app/[locale]/contact/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Textarea } from "@/components/ui/textarea";

export function InquiryForm({
  car,
  known,
  children,
}: {
  /** The car the question is about. */
  car: { slug: string; name: string } | null;
  /** From the account of a signed-in visitor. */
  known: { name: string; email: string; phone: string };
  /** What happens to the data, above the button. */
  children: ReactNode;
}) {
  const t = useTranslations("Contact");
  const id = useId();
  // Controlled: React empties the others after an action.
  const [values, setValues] = useState({ ...known, message: "" });
  const [state, action, pending] = useActionState<InquiryState, FormData>(
    sendInquiry,
    null,
  );
  const error = state?.sent === false ? state.error : null;

  if (state?.sent)
    return (
      <Notice tone="success" role="status">
        {t("sent")}
      </Notice>
    );

  const control = (name: InquiryField) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    onChange: (e: { currentTarget: { value: string } }) => {
      const { value } = e.currentTarget;
      setValues((v) => ({ ...v, [name]: value }));
    },
    "aria-invalid": error === name || undefined,
    "aria-describedby": error === name ? `${id}-error` : undefined,
  });

  const name = control("name");
  const email = control("email");
  const phone = control("phone");
  const message = control("message");

  return (
    <form action={action} className="flex flex-col gap-4">
      {car ? (
        <>
          <input type="hidden" name="car" value={car.slug} />
          <p className="text-[0.9375rem]">
            {t.rich("about", {
              name: car.name,
              strong: (chunks) => <strong>{chunks}</strong>,
            })}
          </p>
        </>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>{t("name")}</Label>
        <Input {...name} autoComplete="name" required maxLength={100} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-email`}>{t("email")}</Label>
          <Input
            {...email}
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-phone`}>{t("phone")}</Label>
          <Input {...phone} type="tel" autoComplete="tel" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-message`}>{t("message")}</Label>
        <Textarea {...message} required maxLength={2000} className="min-h-36" />
      </div>
      {/* For scripts that fill in every field; see the action. */}
      <div hidden>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error ? (
        <Notice id={`${id}-error`} tone="error" role="alert">
          {t(`errors.${error}`)}
        </Notice>
      ) : null}
      {children}
      <Button type="submit" size="lg" loading={pending} className="self-start">
        {t("submit")}
      </Button>
    </form>
  );
}
