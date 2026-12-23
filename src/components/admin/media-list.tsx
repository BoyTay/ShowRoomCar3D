"use client";

import {
  IconArrowLeft,
  IconArrowRight,
  IconTrash,
  IconVideo,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useId, useOptimistic, useState, useTransition } from "react";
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
import { cn } from "@/lib/utils";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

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
    <details>
      <summary className="w-fit cursor-pointer py-1 text-sm underline underline-offset-4">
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

/** The list with the item at `from` taken to `to`. */
function moved<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * The gallery of a car, in the order customers see it. Drag a picture to its
 * place, or use the arrows: they work by keyboard and on a phone.
 */
export function MediaList({ items }: { items: MediaItem[] }) {
  const t = useTranslations("AdminCars.mediaList");
  const tu = useTranslations("AdminCars.upload");
  const tc = useTranslations("AdminCatalog.common");
  const tl = useTranslations("AdminCars.list");
  const say = useToast();
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useOptimistic(items);
  /** The picture being dragged and the place it is over. */
  const [drag, setDrag] = useState<{ id: string; to: number } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; n: number } | null>(
    null,
  );

  const from = drag ? saved.findIndex((m) => m.id === drag.id) : -1;
  const shown = drag && from >= 0 ? moved(saved, from, drag.to) : saved;

  function move(id: string, to: number, undoing = false) {
    const at = saved.findIndex((m) => m.id === id);
    if (!undoing && (at < 0 || at === to)) return;
    startTransition(async () => {
      if (at >= 0) setSaved(moved(saved, at, to));
      const result = await moveMedia({ mediaId: id, to });
      if (!result.ok) say({ error: true, text: tu(`errors.${result.error}`) });
      else if (undoing) say({ text: tl("undone") });
      else say({ text: t("moved"), undo: () => move(id, at, true) });
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const result = await removeMedia({ mediaId: id });
      say(
        result.ok
          ? { text: tc("deleted") }
          : { error: true, text: tu(`errors.${result.error}`) },
      );
    });
  }

  if (!items.length)
    return <p className="text-muted-foreground text-sm">{t("empty")}</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{t("bundleNote")}</p>
      <ol className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
        {shown.map((item, index) => {
          const n = index + 1;
          return (
            <li
              key={item.id}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                if (drag.id !== item.id && drag.to !== index)
                  setDrag({ id: drag.id, to: index });
              }}
              onDrop={(e) => {
                if (!drag) return;
                e.preventDefault();
                move(drag.id, drag.to);
                setDrag(null);
              }}
              className={cn(
                "flex min-w-0 flex-col gap-2 transition-opacity",
                drag?.id === item.id && "opacity-50",
              )}
            >
              <div
                draggable={!pending}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  // Firefox starts a drag only with some data on it.
                  e.dataTransfer.setData("text/plain", item.id);
                  setDrag({ id: item.id, to: index });
                }}
                onDragEnd={() => setDrag(null)}
                className="bg-muted text-muted-foreground relative grid aspect-video cursor-grab place-items-center overflow-hidden rounded-sm active:cursor-grabbing"
              >
                {item.type === "video" ? (
                  <IconVideo aria-hidden="true" className="size-8" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- admin preview of a Storage file
                  <img
                    src={item.src}
                    alt={item.alt?.vi ?? ""}
                    loading="lazy"
                    draggable={false}
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
              </div>
              <div className="flex items-center gap-1">
                <p className="mr-auto min-w-0 font-medium">
                  {n}. {t(`types.${item.type}`)}
                </p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending || index === 0}
                  aria-label={t("moveUp", { n })}
                  onClick={() => move(item.id, index - 1)}
                >
                  <IconArrowLeft aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending || index === shown.length - 1}
                  aria-label={t("moveDown", { n })}
                  onClick={() => move(item.id, index + 1)}
                >
                  <IconArrowRight aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  aria-label={t("remove", { n })}
                  onClick={() => setRemoving({ id: item.id, n })}
                  className="text-destructive"
                >
                  <IconTrash aria-hidden />
                </Button>
              </div>
              <div className="text-muted-foreground flex min-w-0 flex-col gap-0.5 text-sm">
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
                <p className="flex flex-wrap gap-x-4">
                  <a
                    href={item.src}
                    target="_blank"
                    rel="noreferrer"
                    className="py-1 underline underline-offset-4"
                  >
                    {t("open")}
                  </a>
                  {item.sourceUrl ? (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="py-1 underline underline-offset-4"
                    >
                      {t("source")}
                    </a>
                  ) : null}
                </p>
              </div>
              <MediaMetaForm item={item} n={n} />
            </li>
          );
        })}
      </ol>
      <Confirm
        open={removing !== null}
        title={t("removeTitle", { n: removing?.n ?? 0 })}
        text={t("confirmRemove")}
        action={tc("delete")}
        danger
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove(removing.id)}
      />
    </div>
  );
}
