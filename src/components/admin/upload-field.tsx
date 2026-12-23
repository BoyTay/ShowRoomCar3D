"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import {
  attachUpload,
  createUploadUrl,
} from "@/app/[locale]/admin/cars/[id]/upload-actions";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  contentTypeFor,
  type UploadError,
  type UploadKind,
  uploadOptionsFor,
  validateUploadRequest,
} from "@/lib/admin/upload-rules";
import type { GlbIssue } from "@/lib/glb/inspect";
import { createBrowserSupabase } from "@/lib/supabase/client";

/** Keys of AdminCars.upload.errors: the server's errors and the ones only the browser can raise. */
type ErrorCode =
  | UploadError
  | "no_file"
  | "needs_license"
  | "bad_image"
  | "encode_failed"
  | "upload_failed";

type Step = "processing" | "signing" | "uploading" | "checking";
type Outcome =
  | { tone: "error"; code: ErrorCode; issues?: GlbIssue[] }
  | { tone: "success"; warnings: GlbIssue[] };

/** A failure with a message key under AdminCars.upload.errors. */
class UploadFailure extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly issues?: GlbIssue[],
  ) {
    super(code);
  }
}

const LONG_EDGE = 1920;
const THUMBNAIL_EDGE = 640;

/** Re-encodes to WebP at quality 0.85, scaled down so the long edge is at most `longEdge`. */
async function encodeWebp(
  bitmap: ImageBitmap,
  longEdge: number,
): Promise<Blob> {
  const scale = Math.min(1, longEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new UploadFailure("encode_failed");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      // Browsers without WebP encoding silently answer with a PNG.
      (blob) =>
        blob?.type === "image/webp"
          ? resolve(blob)
          : reject(new UploadFailure("encode_failed")),
      "image/webp",
      0.85,
    );
  });
}

/** Direct-to-Storage upload of one file through a signed URL, then the server's own checks. */
async function putFile(
  carId: string,
  kind: UploadKind,
  filename: string,
  blob: Blob,
): Promise<string> {
  const request = validateUploadRequest({ kind, filename, size: blob.size });
  if (!request.ok) throw new UploadFailure(request.error);

  const signed = await createUploadUrl({
    carId,
    kind,
    filename,
    size: blob.size,
  });
  if (!signed.ok) throw new UploadFailure(signed.error);

  const { error } = await createBrowserSupabase()
    .storage.from(signed.data.bucket)
    .uploadToSignedUrl(signed.data.path, signed.data.token, blob, {
      contentType: contentTypeFor(request.ext),
      ...uploadOptionsFor(kind),
    });
  if (error) throw new UploadFailure("upload_failed");
  return signed.data.path;
}

function MetaField({
  id,
  name,
  type = "text",
  disabled,
}: {
  id: string;
  name: "altVi" | "altEn" | "credit" | "license" | "sourceUrl";
  type?: "text" | "url";
  disabled: boolean;
}) {
  const t = useTranslations("AdminCars.upload");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${id}-${name}`}>{t(name)}</Label>
      <Input
        id={`${id}-${name}`}
        name={name}
        type={type}
        maxLength={type === "url" ? 500 : 200}
        disabled={disabled}
      />
    </div>
  );
}

/**
 * Picks a file, prepares it (images are re-encoded to WebP in the browser; panoramas, videos and
 * models keep their bytes), uploads it straight to Storage and asks the server to check and attach
 * it. Nothing large goes through a Server Action: Vercel Hobby caps request bodies at 4.5 MB.
 */
export function UploadField({
  carId,
  kind,
  accept,
  hasLicense = true,
}: {
  carId: string;
  kind: UploadKind;
  accept: string;
  /** Model only: whether the car's licence, author and source are filled in. */
  hasLicense?: boolean;
}) {
  const t = useTranslations("AdminCars.upload");
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const isImage = kind === "cover" || kind === "image";
  const isModel = kind === "model";
  const busy = step !== null;

  async function upload(file: File, data: FormData) {
    const text = (name: string) => String(data.get(name) ?? "");
    const meta = {
      alt: {
        vi: text("altVi").trim(),
        en: text("altEn").trim(),
      },
      credit: text("credit"),
      license: text("license"),
      sourceUrl: text("sourceUrl"),
    };

    let main: Blob = file;
    let small: Blob | null = null;
    let filename = file.name;
    if (isImage) {
      // Only jpg/jpeg/webp are accepted, whatever the browser can decode.
      const request = validateUploadRequest({ kind, filename, size: 0 });
      if (!request.ok) throw new UploadFailure(request.error);
      setStep("processing");
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      }).catch(() => {
        throw new UploadFailure("bad_image");
      });
      try {
        main = await encodeWebp(bitmap, LONG_EDGE);
        if (kind === "cover") small = await encodeWebp(bitmap, THUMBNAIL_EDGE);
      } finally {
        bitmap.close();
      }
      filename = "image.webp";
    }

    setStep("uploading");
    const path = await putFile(carId, kind, filename, main);
    const path640 = small
      ? await putFile(carId, kind, filename, small)
      : undefined;

    setStep("checking");
    const result = await attachUpload({ carId, kind, path, path640, ...meta });
    if (!result.ok) throw new UploadFailure(result.error, result.issues);
    return result.data.warnings;
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get("file");
    setOutcome(null);
    if (!(file instanceof File) || file.size === 0)
      return setOutcome({ tone: "error", code: "no_file" });
    if (isModel && !hasLicense)
      return setOutcome({ tone: "error", code: "needs_license" });

    try {
      const warnings = await upload(file, data);
      form.current?.reset();
      setOutcome({ tone: "success", warnings });
    } catch (error) {
      if (!(error instanceof UploadFailure)) console.error(error);
      setOutcome({
        tone: "error",
        code: error instanceof UploadFailure ? error.code : "failed",
        issues: error instanceof UploadFailure ? error.issues : undefined,
      });
    } finally {
      setStep(null);
    }
  }

  const issueLine = (issue: GlbIssue) =>
    t(`glb.${issue.code}`, { detail: issue.detail ?? "" });

  return (
    <form
      ref={form}
      onSubmit={onSubmit}
      className="flex max-w-xl flex-col gap-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-file`}>{t(`kinds.${kind}.label`)}</Label>
        <Input
          id={`${id}-file`}
          name="file"
          type="file"
          accept={accept}
          disabled={busy}
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {t(`kinds.${kind}.hint`)}
        </p>
        {isModel && !hasLicense ? (
          <p className="text-muted-foreground text-xs">{t("needsLicense")}</p>
        ) : null}
      </div>

      {isModel ? null : (
        <details>
          <summary className="w-fit cursor-pointer py-1 text-sm underline underline-offset-4">
            {t("metaTitle")}
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <MetaField id={id} name="altVi" disabled={busy} />
            <MetaField id={id} name="altEn" disabled={busy} />
            <MetaField id={id} name="credit" disabled={busy} />
            <MetaField id={id} name="license" disabled={busy} />
            <MetaField id={id} name="sourceUrl" type="url" disabled={busy} />
          </div>
        </details>
      )}

      <div aria-live="polite" className="flex flex-col gap-2">
        {step ? (
          <p className="text-muted-foreground text-sm">{t(`steps.${step}`)}</p>
        ) : null}
        {outcome?.tone === "error" ? (
          <FormAlert tone="error">
            {t(`errors.${outcome.code}`)}
            {outcome.issues?.length ? (
              <ul className="mt-1 list-disc pl-5">
                {outcome.issues.map((issue, index) => (
                  <li key={`${issue.code}-${index}`}>{issueLine(issue)}</li>
                ))}
              </ul>
            ) : null}
          </FormAlert>
        ) : null}
        {outcome?.tone === "success" ? (
          <>
            <FormAlert tone="success">{t("done")}</FormAlert>
            {outcome.warnings.length ? (
              <div className="text-sm">
                <p>{t("warningsTitle")}</p>
                <ul className="list-disc pl-5">
                  {outcome.warnings.map((issue, index) => (
                    <li key={`${issue.code}-${index}`}>{issueLine(issue)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <Button
        type="submit"
        variant="outline"
        loading={busy}
        className="self-start"
      >
        {t("submit")}
      </Button>
    </form>
  );
}
