"use client";

import { IconMenu2, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Suspense, useRef, useState, type ReactNode } from "react";
import { HpMark } from "@/components/hp-mark";
import { SiteLinks, SiteNav } from "@/components/site-nav";
import { Button } from "@/components/ui/button";

/**
 * The full-screen menu of phones and tablets, in a native modal <dialog> (the
 * browser gives the focus trap, Esc and the focus back on the button). Its
 * content is there only while it is open, so that the language and currency
 * pickers are not on the page twice.
 */
export function SiteMenu({
  children,
}: {
  /** Settings and account, at the foot of the menu. */
  children: ReactNode;
}) {
  const t = useTranslations("Header");
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => dialog.current?.close();

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        aria-label={t("openMenu")}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <IconMenu2 aria-hidden="true" />
      </Button>
      <dialog
        ref={dialog}
        aria-label={t("menu")}
        onClose={() => setOpen(false)}
        className="bg-background text-foreground open:animate-from-right m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto"
      >
        {open ? (
          <div className="flex min-h-full flex-col px-5 pb-6">
            <div className="flex h-(--header-height) shrink-0 items-center justify-between">
              <span className="font-heading flex items-center gap-2.5 text-[1.0625rem] font-semibold">
                <HpMark className="h-6 shrink-0" />
                {t("brand")}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={t("closeMenu")}
                onClick={close}
              >
                <IconX aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-5 mb-10">
              <Suspense
                fallback={<SiteLinks place="menu" onNavigate={close} />}
              >
                <SiteNav place="menu" onNavigate={close} />
              </Suspense>
            </div>
            {/* A link in here leads to another page: close the menu with it. */}
            <div
              className="mt-auto"
              onClick={(e) => {
                if ((e.target as Element).closest("a")) close();
              }}
            >
              {children}
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
