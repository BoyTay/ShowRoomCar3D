"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * Asks before a step that matters. The step runs from the button named after
 * it; Esc and "Cancel" leave everything as it is.
 */
export function Confirm({
  open,
  title,
  text,
  action,
  danger,
  disabled,
  children,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  text: string;
  /** The button's words: what is about to happen. */
  action: string;
  danger?: boolean;
  disabled?: boolean;
  children?: ReactNode;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("Admin");
  return (
    <AlertDialog.Root open={open} onOpenChange={(to) => !to && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/45 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
        {/* Outside the admin area in the page, so its colours are set again. */}
        <AlertDialog.Popup className="light bg-background text-foreground fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-1/2 flex-col gap-4 overflow-y-auto rounded-lg p-6 transition-[opacity,scale] duration-150 outline-none data-ending-style:opacity-0 data-starting-style:scale-97 data-starting-style:opacity-0 motion-reduce:transition-none">
          <AlertDialog.Title className="text-lg leading-snug font-semibold">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-muted-foreground text-[0.9375rem]">
            {text}
          </AlertDialog.Description>
          {children}
          <div className="mt-1 flex flex-wrap justify-end gap-2.5">
            <AlertDialog.Close render={<Button variant="outline" />}>
              {t("cancel")}
            </AlertDialog.Close>
            <Button
              variant={danger ? "destructive" : "default"}
              disabled={disabled}
              onClick={() => {
                onClose();
                onConfirm();
              }}
            >
              {action}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
