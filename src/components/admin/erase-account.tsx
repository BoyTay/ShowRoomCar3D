"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { eraseAccount } from "@/app/[locale]/admin/users/actions";
import { Button } from "@/components/ui/button";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

/** Carries out a customer's request. It cannot be undone, so it asks first. */
export function EraseAccount({
  userId,
  name,
}: {
  userId: string;
  name: string;
}) {
  const t = useTranslations("Admin.erasure");
  const say = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        loading={pending}
        aria-label={t("eraseFor", { name })}
        onClick={() => setOpen(true)}
      >
        {t("erase")}
      </Button>
      <Confirm
        open={open}
        danger
        title={t("eraseFor", { name })}
        text={t("confirm")}
        action={t("erase")}
        onClose={() => setOpen(false)}
        onConfirm={() =>
          startTransition(async () => {
            const result = await eraseAccount(userId);
            say(
              result.ok
                ? { text: t("done", { name }) }
                : { error: true, text: t(`errors.${result.error}`) },
            );
          })
        }
      />
    </>
  );
}
