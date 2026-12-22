"use client";

import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export type GalleryItem = {
  id: string;
  /** Final public URL (already built with publicAssetUrl). */
  src: string;
  /** A smaller copy for the thumbnail, where there is one. */
  thumb?: string;
  alt: string;
  credit?: string | null;
  license?: string | null;
};

/**
 * Thumbnail grid with a native <dialog> lightbox. The browser gives us the
 * focus trap, Esc-to-close and the inert background; we add Left/Right arrows
 * and send focus back to the thumbnail that opened the dialog. There is no
 * animation, so prefers-reduced-motion is respected by construction.
 */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const t = useTranslations("Car.gallery");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [index, setIndex] = useState(0);

  const total = items.length;
  const current = items[index];

  const creditLine = (item: GalleryItem) =>
    item.credit
      ? item.license
        ? t("creditLicense", { credit: item.credit, license: item.license })
        : t("credit", { credit: item.credit })
      : null;

  function open(i: number, opener: HTMLElement) {
    openerRef.current = opener;
    setIndex(i);
    dialogRef.current?.showModal();
  }

  const step = (delta: number) => setIndex((i) => (i + delta + total) % total);

  function onKeyDown(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    }
  }

  // Fires for Esc, the close button and backdrop clicks alike.
  function onClose() {
    openerRef.current?.focus();
  }

  return (
    <>
      <ul className="grid grid-cols-4 gap-2.5">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={(e) => open(i, e.currentTarget)}
              aria-label={t("open", { index: i + 1, total })}
              className="block w-full cursor-pointer overflow-hidden rounded-sm opacity-75 transition-opacity hover:opacity-100 focus-visible:opacity-100"
            >
              <Image
                src={item.thumb ?? item.src}
                alt={item.alt}
                width={320}
                height={180}
                unoptimized
                // The large photo above comes first.
                fetchPriority="low"
                className="aspect-video min-h-11 w-full object-cover"
              />
            </button>
            {creditLine(item) ? (
              <p className="text-muted-foreground mt-1 text-xs">
                {creditLine(item)}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={t("dialog")}
        onKeyDown={onKeyDown}
        onClose={onClose}
        onClick={(e) => {
          // A click on the backdrop targets the <dialog> element itself.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="bg-background text-foreground m-auto w-[min(94vw,80rem)] max-w-none rounded-xl p-0 backdrop:bg-black/80"
      >
        {current ? (
          <div className="flex flex-col gap-3 p-4">
            <Image
              src={current.src}
              alt={current.alt}
              width={1280}
              height={800}
              unoptimized
              className="max-h-[74svh] w-full rounded-sm object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">{creditLine(current)}</p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  onClick={() => step(-1)}
                  disabled={total < 2}
                  variant="outline"
                  size="icon"
                  aria-label={t("prev")}
                >
                  <IconChevronLeft aria-hidden="true" />
                </Button>
                <span aria-live="polite" className="whitespace-nowrap">
                  {t("position", { index: index + 1, total })}
                </span>
                <Button
                  type="button"
                  onClick={() => step(1)}
                  disabled={total < 2}
                  variant="outline"
                  size="icon"
                  aria-label={t("next")}
                >
                  <IconChevronRight aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  variant="outline"
                >
                  {t("close")}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
