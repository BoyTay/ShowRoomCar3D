"use client";

import { Dialog } from "@base-ui/react/dialog";
import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useId, useState } from "react";
import {
  bookTestDrive,
  type BookingState,
} from "@/app/[locale]/account/bookings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Textarea } from "@/components/ui/textarea";
import { usePathname } from "@/i18n/navigation";
import { type SlotDay, TEST_DRIVE_ANCHOR } from "@/lib/bookings/slots";
import { SlotPicker } from "./slot-picker";

export function TestDriveDialog({
  carId,
  name,
  days,
  taken,
  phone: known,
}: {
  carId: string;
  name: string;
  days: SlotDay[];
  taken: string[];
  /** From the profile; may be empty. */
  phone: string;
}) {
  const t = useTranslations("Bookings.dialog");
  const path = usePathname();
  const id = useId();
  const [open, setOpen] = useState(false);
  // Controlled: React empties the others after an action.
  const [phone, setPhone] = useState(known);
  const [note, setNote] = useState("");
  const [state, action, pending] = useActionState<BookingState, FormData>(
    bookTestDrive,
    null,
  );

  // Back from signing in: carry on where the button was pressed.
  useEffect(() => {
    if (window.location.hash !== `#${TEST_DRIVE_ANCHOR}`) return;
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

  const badPhone = state?.error === "bad_phone";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button variant="outline" size="lg" />}>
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
          <Dialog.Description className="text-muted-foreground mt-2 text-[0.9375rem]">
            {t("text")}
          </Dialog.Description>
          <form action={action} className="mt-5 flex flex-col gap-4">
            <input type="hidden" name="carId" value={carId} />
            <input type="hidden" name="next" value={path} />
            <SlotPicker days={days} taken={taken} />
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-phone`}>{t("phone")}</Label>
              <Input
                id={`${id}-phone`}
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                aria-invalid={badPhone || undefined}
                aria-describedby={badPhone ? `${id}-error` : undefined}
                onChange={(e) => setPhone(e.currentTarget.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-note`}>{t("note")}</Label>
              <Textarea
                id={`${id}-note`}
                name="note"
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
              />
            </div>
            {state ? (
              <Notice id={`${id}-error`} tone="error" role="alert">
                {t(`errors.${state.error}`)}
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
