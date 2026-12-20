"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  moveMedia,
  removeMedia,
} from "@/app/[locale]/admin/cars/[id]/upload-actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import type { UploadError } from "@/lib/admin/upload-rules";

export type MediaItem = {
  id: string;
  type: "image" | "panorama" | "video";
  /** Public URL of the file. */
  src: string;
  alt: string | null;
  credit: string | null;
  license: string | null;
  sourceUrl: string | null;
};

/** The gallery of a car, in display order, with controls to reorder and delete items. */
export function MediaList({ items }: { items: MediaItem[] }) {
  const t = useTranslations("AdminCars.mediaList");
  const tu = useTranslations("AdminCars.upload");
  const [error, setError] = useState<UploadError | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => ReturnType<typeof moveMedia>) {
    startTransition(async () => {
      const result = await action();
      setError(result.ok ? null : result.error);
    });
  }

  if (!items.length)
    return <p className="text-muted-foreground text-sm">{t("empty")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t("bundleNote")}</p>
      {error ? (
        <FormAlert tone="error">{tu(`errors.${error}`)}</FormAlert>
      ) : null}
      <ol className="flex flex-col gap-3">
        {items.map((item, index) => {
          const n = index + 1;
          return (
            <li
              key={item.id}
              className="flex flex-wrap items-start gap-3 rounded-md border p-3"
            >
              {item.type === "video" ? (
                <span className="bg-muted flex h-20 w-32 items-center justify-center rounded text-xs">
                  {t("types.video")}
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- admin preview of a Storage file
                <img
                  src={item.src}
                  alt={item.alt ?? ""}
                  loading="lazy"
                  className="h-20 w-32 rounded object-cover"
                />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                <p className="font-medium">
                  {n}. {t(`types.${item.type}`)}
                </p>
                <a
                  href={item.src}
                  target="_blank"
                  rel="noreferrer"
                  className="w-fit underline"
                >
                  {t("open")}
                </a>
                {item.credit ? (
                  <p>
                    {t("credit")}: {item.credit}
                  </p>
                ) : null}
                {item.license ? (
                  <p>
                    {t("license")}: {item.license}
                  </p>
                ) : null}
                {item.sourceUrl ? (
                  <p className="break-all">
                    {t("source")}:{" "}
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      {item.sourceUrl}
                    </a>
                  </p>
                ) : null}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending || index === 0}
                  aria-label={t("moveUp", { n })}
                  onClick={() =>
                    run(() => moveMedia({ mediaId: item.id, direction: "up" }))
                  }
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pending || index === items.length - 1}
                  aria-label={t("moveDown", { n })}
                  onClick={() =>
                    run(() =>
                      moveMedia({ mediaId: item.id, direction: "down" }),
                    )
                  }
                >
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={pending}
                  aria-label={t("remove", { n })}
                  onClick={() => {
                    if (window.confirm(t("confirmRemove")))
                      run(() => removeMedia({ mediaId: item.id }));
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
