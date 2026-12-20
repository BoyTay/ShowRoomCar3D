"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

export type GalleryItem = {
  id: string;
  /** Final public URL (already built with publicAssetUrl). */
  src: string;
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
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={(e) => open(i, e.currentTarget)}
              aria-label={t("open", { index: i + 1, total })}
              className="focus-visible:ring-ring block w-full overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:outline-none"
            >
              <Image
                src={item.src}
                alt={item.alt}
                width={320}
                height={200}
                unoptimized
                className="aspect-[8/5] w-full object-cover"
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
        className="bg-background text-foreground m-auto w-[min(92vw,64rem)] rounded-xl p-0 backdrop:bg-black/70"
      >
        {current ? (
          <div className="flex flex-col gap-3 p-4">
            <Image
              src={current.src}
              alt={current.alt}
              width={1280}
              height={800}
              unoptimized
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">{creditLine(current)}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  disabled={total < 2}
                  className="rounded-lg border px-3 py-1.5 disabled:opacity-50"
                >
                  {t("prev")}
                </button>
                <span aria-live="polite">
                  {t("position", { index: index + 1, total })}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  disabled={total < 2}
                  className="rounded-lg border px-3 py-1.5 disabled:opacity-50"
                >
                  {t("next")}
                </button>
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-lg border px-3 py-1.5"
                >
                  {t("close")}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
