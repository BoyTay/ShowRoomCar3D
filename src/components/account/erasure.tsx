"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  requestErasure,
  withdrawErasure,
} from "@/app/[locale]/account/profile/erasure-actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** On the profile: asks the showroom to erase the account, or takes that back. */
export function Erasure({
  requestedOn,
}: {
  /** The day it was asked for, as shown; null when it was not. */
  requestedOn: string | null;
}) {
  return requestedOn ? <Requested on={requestedOn} /> : <Ask />;
}

function Requested({ on }: { on: string }) {
  const t = useTranslations("Account.erasure");
  const [state, action, pending] = useActionState(withdrawErasure, null);
  return (
    <form action={action} className="flex flex-col items-start gap-4">
      <Notice tone="warning" role="status">
        <p className="font-medium">{t("requested", { date: on })}</p>
        <p>{t("requestedText")}</p>
      </Notice>
      {state ? (
        <Notice tone="error" role="alert">
          {t(`errors.${state.error}`)}
        </Notice>
      ) : null}
      <Button type="submit" variant="outline" loading={pending}>
        {t("withdraw")}
      </Button>
    </form>
  );
}

function Ask() {
  const t = useTranslations("Account.erasure");
  const [state, action, pending] = useActionState(requestErasure, null);
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-muted-foreground leading-relaxed">{t("text")}</p>
      <AlertDialog.Root>
        <AlertDialog.Trigger render={<Button variant="destructive" />}>
          {t("ask")}
        </AlertDialog.Trigger>
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
          <AlertDialog.Popup className="bg-background text-foreground fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-1/2 flex-col gap-4 overflow-y-auto rounded-lg border p-5 transition-[opacity,scale] duration-150 outline-none data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none sm:p-7">
            <AlertDialog.Title className="text-xl leading-snug font-semibold">
              {t("confirmTitle")}
            </AlertDialog.Title>
            <AlertDialog.Description className="leading-relaxed">
              {t("confirmText")}
            </AlertDialog.Description>
            {state ? (
              <Notice tone="error" role="alert">
                {t(`errors.${state.error}`)}
              </Notice>
            ) : null}
            <form
              action={action}
              className="mt-1 flex flex-wrap justify-end gap-2.5"
            >
              <AlertDialog.Close
                render={<Button type="button" variant="outline" />}
              >
                {t("keep")}
              </AlertDialog.Close>
              <Button type="submit" variant="destructive" loading={pending}>
                {t("confirm")}
              </Button>
            </form>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}
