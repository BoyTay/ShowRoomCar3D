"use client";

import { IconArrowDown, IconArrowUp, IconTrash } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  moveMedia,
  removeMedia,
  updateMediaMeta,
} from "@/app/[locale]/admin/cars/[id]/upload-actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UploadError } from "@/lib/admin/upload-rules";
import type { I18nText } from "@/lib/i18n-text";

export type MediaItem = {
  id: string;
  type: "image" | "panorama" | "video";
  /** Public URL of the file. */
  src: string;
  alt: I18nText | null;
  credit: string | null;
  license: string | null;
  sourceUrl: string | null;
};

/**
 * Fixes the alt text, credit, licence and source link of one item without uploading it again.
 * Native inputs with labels, same limits as the upload form.
 */
function MediaMetaForm({ item, n }: { item: MediaItem; n: number }) {
  const t = useTranslations("AdminCars.mediaList");
  const tu = useTranslations("AdminCars.upload");
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<UploadError | "saved" | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "");
    startTransition(async () => {
      const result = await updateMediaMeta({
        mediaId: item.id,
        alt: { vi: text("altVi").trim(), en: text("altEn").trim() },
        credit: text("credit"),
        license: text("license"),
        sourceUrl: text("sourceUrl"),
      });
      setOutcome(result.ok ? "saved" : result.error);
    });
  }

  const fields = [
    { name: "altVi", value: item.alt?.vi },
    { name: "altEn", value: item.alt?.en },
    { name: "credit", value: item.credit },
    { name: "license", value: item.license },
    { name: "sourceUrl", value: item.sourceUrl, type: "url" },
  ] as const;

  return (
    <details className="w-full basis-full">
      <summary className="w-fit cursor-pointer text-sm underline">
        {t("editMeta")}
      </summary>
      <form
        onSubmit={onSubmit}
        className="mt-3 flex max-w-xl flex-col gap-3"
        aria-label={t("editMetaFor", { n })}
      >
        {fields.map((field) => (
          <div key={field.name} className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-${field.name}`}>{tu(field.name)}</Label>
            <Input
              id={`${id}-${field.name}`}
              name={field.name}
              type={"type" in field ? field.type : "text"}
              maxLength={"type" in field ? 500 : 200}
              defaultValue={field.value ?? ""}
              disabled={pending}
            />
          </div>
        ))}
        <div aria-live="polite">
          {outcome === "saved" ? (
            <FormAlert tone="success">{t("metaSaved")}</FormAlert>
          ) : outcome ? (
            <FormAlert tone="error">{tu(`errors.${outcome}`)}</FormAlert>
          ) : null}
        </div>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          loading={pending}
          className="self-start"
        >
          {t("saveMeta")}
        </Button>
      </form>
    </details>
  );
}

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
                  alt={item.alt?.vi ?? ""}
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
                  size="icon-sm"
                  disabled={pending || index === 0}
                  aria-label={t("moveUp", { n })}
                  onClick={() =>
                    run(() => moveMedia({ mediaId: item.id, direction: "up" }))
                  }
                >
                  <IconArrowUp aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  disabled={pending || index === items.length - 1}
                  aria-label={t("moveDown", { n })}
                  onClick={() =>
                    run(() =>
                      moveMedia({ mediaId: item.id, direction: "down" }),
                    )
                  }
                >
                  <IconArrowDown aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-sm"
                  disabled={pending}
                  aria-label={t("remove", { n })}
                  onClick={() => {
                    if (window.confirm(t("confirmRemove")))
                      run(() => removeMedia({ mediaId: item.id }));
                  }}
                >
                  <IconTrash aria-hidden />
                </Button>
              </div>
              <MediaMetaForm item={item} n={n} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
