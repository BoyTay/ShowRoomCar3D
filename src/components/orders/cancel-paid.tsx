"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import {
  cancelPaidOrder,
  type CancelState,
} from "@/app/[locale]/account/orders/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/**
 * Gives up a paid order, after saying whether the deposit comes back. `free` is
 * sent along: if it stopped being true meanwhile, the server changes nothing.
 */
export function CancelPaid({
  orderId,
  free,
  amount,
}: {
  orderId: string;
  free: boolean;
  amount: string;
}) {
  const t = useTranslations("Orders.cancelPaid");
  const tOrder = useTranslations("Orders");
  const [state, action, pending] = useActionState<CancelState, FormData>(
    cancelPaidOrder,
    null,
  );
  // The page may refresh itself while the question is open. What the customer
  // is about to agree to must not change under their finger: it stays as it was
  // asked until the server has told them that the time ran out.
  const [asked, setAsked] = useState(free);
  const refund = state?.error === "too_late" ? free : asked;
  return (
    <AlertDialog.Root
      onOpenChange={(open) => {
        if (open) setAsked(free);
      }}
    >
      <AlertDialog.Trigger render={<Button size="lg" variant="outline" />}>
        {tOrder("cancel")}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <AlertDialog.Popup className="bg-background text-foreground fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-1/2 flex-col gap-4 overflow-y-auto rounded-lg border p-5 transition-[opacity,scale] duration-150 outline-none data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none sm:p-7">
          <AlertDialog.Title className="text-xl leading-snug font-semibold">
            {t("title")}
          </AlertDialog.Title>
          <AlertDialog.Description className="leading-relaxed">
            {t(refund ? "askFree" : "askLate", { amount })}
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
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="refund" value={refund ? "1" : "0"} />
            <AlertDialog.Close
              render={<Button type="button" variant="outline" />}
            >
              {t("keep")}
            </AlertDialog.Close>
            <Button type="submit" variant="destructive" loading={pending}>
              {t(refund ? "confirmFree" : "confirmLate")}
            </Button>
          </form>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
