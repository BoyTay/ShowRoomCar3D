"use client";

import { Dialog } from "@base-ui/react/dialog";
import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useState } from "react";
import {
  placeDeposit,
  type DepositState,
} from "@/app/[locale]/account/orders/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Notice } from "@/components/ui/notice";
import { Link, usePathname } from "@/i18n/navigation";
import { DEPOSIT_ANCHOR } from "@/lib/orders/state";

/**
 * What the customer agrees to before the gateway: the amounts, how long the
 * car is held and when the deposit comes back. The amounts are only shown
 * here; the server works them out again.
 */
export function DepositDialog({
  carId,
  name,
  price,
  deposit,
  percent,
  holdMinutes,
}: {
  carId: string;
  name: string;
  price: string;
  deposit: string;
  /** Null when the ceiling applies instead. */
  percent: string | null;
  holdMinutes: number;
}) {
  const t = useTranslations("Car.deposit");
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<DepositState, FormData>(
    placeDeposit,
    null,
  );

  // Back from signing in: carry on where the button was pressed.
  useEffect(() => {
    if (window.location.hash !== `#${DEPOSIT_ANCHOR}`) return;
    const timer = setTimeout(() => {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
      setOpen(true);
    });
    return () => clearTimeout(timer);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        render={<Button variant="outline" size="lg" className="flex-1" />}
      >
        {t("button")}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/60 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="bg-background text-foreground fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg -translate-1/2 flex-col overflow-y-auto rounded-lg border p-5 transition-[opacity,scale] duration-150 outline-none data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl leading-snug font-semibold">
              {t("title", { name })}
            </Dialog.Title>
            <Dialog.Close
              render={<Button variant="ghost" size="icon" />}
              aria-label={t("close")}
              className="-mt-2 -mr-2 shrink-0"
            >
              <IconX aria-hidden />
            </Dialog.Close>
          </div>
          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 tabular-nums">
            <dt className="text-muted-foreground">{t("price")}</dt>
            <dd className="text-right">{price}</dd>
            <dt className="self-center font-medium">
              {percent ? t("amount", { percent }) : t("amountMax")}
            </dt>
            <dd className="font-heading text-right text-2xl font-semibold">
              {deposit}
            </dd>
          </dl>
          <ul className="marker:text-muted-foreground mt-5 flex list-disc flex-col gap-2 pl-5 text-[0.9375rem]">
            <li>{t("rules.hold", { minutes: holdMinutes })}</li>
            <li>{t("rules.free")}</li>
            <li>{t("rules.late")}</li>
            <li>{t("rules.showroom")}</li>
          </ul>
          <Notice tone="info" className="mt-5">
            {t("sandbox")}
          </Notice>
          <form action={action} className="mt-3 flex flex-col gap-4">
            <input type="hidden" name="carId" value={carId} />
            <input type="hidden" name="next" value={path} />
            <div className="flex min-h-11 items-center gap-3">
              <Checkbox name="agree" id="deposit-agree" required />
              <label htmlFor="deposit-agree" className="py-2">
                {t.rich("agree", {
                  terms: (chunks) => (
                    <Link
                      href="/deposit-terms"
                      target="_blank"
                      className="underline underline-offset-4"
                    >
                      {chunks}
                    </Link>
                  ),
                })}
              </label>
            </div>
            {state ? (
              <Notice tone="error" role="alert">
                {t(`errors.${state.error}`)}{" "}
                {state.orderId ? (
                  <Link
                    href={`/account/orders/${state.orderId}`}
                    className="underline underline-offset-4"
                  >
                    {t("openOrder")}
                  </Link>
                ) : null}
              </Notice>
            ) : null}
            <Button type="submit" size="lg" loading={pending}>
              {t("submit")}
            </Button>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
