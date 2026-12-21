"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { auditOrFailed, staffOrNull } from "@/lib/admin/catalog-action";
import {
  isMp4Brand,
  isOwnUploadPath,
  isUploadKind,
  type UploadError,
  type UploadKind,
  UPLOAD_RULES,
  buildObjectPath,
  validateUploadRequest,
} from "@/lib/admin/upload-rules";
import type { ActionData } from "@/lib/action-result";
import { publicAssetUrl } from "@/lib/assets";
import { invalidateCar } from "@/lib/catalog/cache";
import { inspectGlb, type GlbIssue } from "@/lib/glb/inspect";
import type { I18nText } from "@/lib/i18n-text";
import { readImageSize } from "@/lib/media/image-size";
import { sniffMedia } from "@/lib/media/sniff";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { optionalI18nTextSchema } from "@/lib/validation/catalog";

type Fail = { ok: false; error: UploadError; issues?: GlbIssue[] };
type Admin = ReturnType<typeof createAdminSupabase>;
type Session = Awaited<ReturnType<typeof createServerSupabase>>;
type Bucket = (typeof UPLOAD_RULES)[UploadKind]["bucket"];

const fail = (error: UploadError, issues?: GlbIssue[]): Fail =>
  issues ? { ok: false, error, issues } : { ok: false, error };

const isFail = (value: unknown): value is Fail =>
  typeof value === "object" &&
  value !== null &&
  "ok" in value &&
  value.ok === false;

/** Logs an unexpected database or Storage error and returns the generic failure. */
function failed(action: string, error: unknown): Fail {
  console.error(`${action} failed`, error);
  return fail("failed");
}

/** Best-effort delete of objects the server will not use (the caller has the result in hand). */
async function removeObjects(admin: Admin, bucket: Bucket, paths: string[]) {
  if (!paths.length) return;
  const { error } = await admin.storage.from(bucket).remove(paths);
  if (error) console.error("storage remove failed", { bucket, paths, error });
}

/**
 * The Storage path of `url` when it is one of this car's own uploads, else null. Looking for
 * `cars/{carId}/...` instead of the base URL keeps this working when public URLs move to a CDN,
 * and never deletes a file that belongs to another car or to somewhere else.
 */
function ownedPath(carId: string, url: string | null): string | null {
  if (!url) return null;
  const start = url.indexOf(`/cars/${carId}/`);
  if (start < 0) return null;
  const path = url.slice(start + 1).split(/[?#]/)[0] ?? "";
  return /^cars\/[0-9a-f-]{36}\/(model|cover|image|panorama|video)\/[A-Za-z0-9-]+\.[a-z0-9]+$/.test(
    path,
  )
    ? path
    : null;
}

/**
 * Where a cover's 640 px copy lives: next to the main file as `{name}-640.{ext}`. The pair can
 * then be found again from the main file alone (removing or replacing a cover).
 */
function thumbnailPathFor(mainPath: string, uploaded640: string): string {
  const ext = uploaded640.slice(uploaded640.lastIndexOf(".") + 1);
  return `${mainPath.slice(0, mainPath.lastIndexOf("."))}-640.${ext}`;
}

/** True for a path under `cars/{id}/cover/`. */
const isCoverPath = (path: string) => path.split("/")[2] === "cover";

type Car = {
  id: string;
  glb_url: string | null;
  thumbnail_url: string | null;
};

/**
 * The car, or the failure to return: staff read every car under RLS. `id` is the database's own
 * (lower-case) spelling: every path is built from and checked against it.
 */
async function loadCar(db: Session, carId: string): Promise<Car | Fail> {
  const { data, error } = await db
    .from("cars")
    .select("id, glb_url, thumbnail_url")
    .eq("id", carId)
    .maybeSingle();
  if (error) return failed("load car", error);
  return data ?? fail("not_found");
}

async function auditOrFail(entry: Parameters<typeof auditOrFailed>[0]) {
  return (await auditOrFailed(entry)) ? fail("failed") : null;
}

// createUploadUrl -------------------------------------------------------------------------

/**
 * Hands the browser a one-time signed URL to upload straight to Storage (the body of a Server
 * Action is capped at 4.5 MB on Vercel Hobby). The path is chosen here; the file name only
 * supplies the extension. The upload is checked again by attachUpload. Staff only.
 */
export async function createUploadUrl(input: {
  carId: string;
  kind: string;
  filename: string;
  size: number;
}): Promise<
  ActionData<UploadError, { bucket: Bucket; path: string; token: string }>
> {
  const user = await staffOrNull();
  if (!user) return fail("forbidden");

  const carId = z.uuid().safeParse(input?.carId);
  if (!carId.success) return fail("not_found");
  const db = await createServerSupabase();
  const car = await loadCar(db, carId.data);
  if (isFail(car)) return car;

  const request = validateUploadRequest({
    kind: typeof input.kind === "string" ? input.kind : "",
    filename: typeof input.filename === "string" ? input.filename : "",
    size: typeof input.size === "number" ? input.size : NaN,
  });
  if (!request.ok) return fail(request.error);

  const path = buildObjectPath(car.id, request.kind, request.ext);
  const { bucket } = UPLOAD_RULES[request.kind];
  // The session client: the staff Storage policies are a second layer of defence.
  const { data, error } = await db.storage
    .from(bucket)
    .createSignedUploadUrl(path, { upsert: false });
  if (error || !data) return failed("createSignedUploadUrl", error);
  return { ok: true, data: { bucket, path, token: data.token } };
}

// attachUpload ----------------------------------------------------------------------------

type Meta = {
  alt: I18nText | null;
  credit: string | null;
  license: string | null;
  source_url: string | null;
};

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return value.trim().slice(0, max) || null;
}

/** Credit fields come from a form: trimmed, bounded, and only http(s) links are kept. */
function cleanMeta(input: {
  alt?: unknown;
  credit?: unknown;
  license?: unknown;
  sourceUrl?: unknown;
}): Meta {
  const alt = optionalI18nTextSchema.safeParse(input.alt);
  const link = text(input.sourceUrl, 500);
  let sourceUrl: string | null = null;
  try {
    if (link && /^https?:$/.test(new URL(link).protocol)) sourceUrl = link;
  } catch {
    // not a URL: dropped
  }
  return {
    alt: alt.success ? alt.data : null,
    credit: text(input.credit, 200),
    license: text(input.license, 100),
    source_url: sourceUrl,
  };
}

const PANORAMA_MAX = { width: 8192, height: 4096 };

/** Downloads one uploaded object and checks its real bytes against the rules of `kind`. */
async function inspectUpload(
  admin: Admin,
  kind: UploadKind,
  path: string,
): Promise<{ ok: true; warnings: GlbIssue[] } | Fail> {
  const rule = UPLOAD_RULES[kind];
  const { data, error } = await admin.storage.from(rule.bucket).download(path);
  if (error || !data) return fail("missing");

  const bytes = new Uint8Array(await data.arrayBuffer());
  // What the client declared is not trusted: this is the size that was stored.
  if (bytes.length > rule.maxBytes) return fail("too_large");

  const sniffed = sniffMedia(bytes);
  if (!sniffed || !rule.kinds.includes(sniffed)) return fail("bad_type");

  if (kind === "video") {
    // sniffMedia answers "mp4" for any ftyp box, QuickTime and HEIC included.
    return isMp4Brand(bytes) ? { ok: true, warnings: [] } : fail("bad_type");
  }

  if (kind === "model") {
    const report = inspectGlb(bytes);
    return report.ok
      ? { ok: true, warnings: report.warnings }
      : fail("invalid_glb", report.errors);
  }

  const size = readImageSize(bytes);
  if (!size) return fail("bad_type");
  if (kind === "panorama") {
    const equirectangular =
      Math.abs(size.width - 2 * size.height) <= 0.02 * size.height;
    if (
      !equirectangular ||
      size.width > PANORAMA_MAX.width ||
      size.height > PANORAMA_MAX.height
    )
      return fail("bad_ratio");
  }
  return { ok: true, warnings: [] };
}

type MediaRow = { id: string; sort_order: number; url: string };

async function listMedia(
  db: Session,
  carId: string,
): Promise<MediaRow[] | Fail> {
  const { data, error } = await db
    .from("car_media")
    .select("id, sort_order, url")
    .eq("car_id", carId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  return error ? failed("list car_media", error) : data;
}

async function setSortOrder(db: Session, id: string, sortOrder: number) {
  const { error } = await db
    .from("car_media")
    .update({ sort_order: sortOrder })
    .eq("id", id);
  return error ? failed("update car_media order", error) : null;
}

type AttachInput = {
  carId: string;
  kind: string;
  path: string;
  path640?: string;
  alt?: I18nText;
  credit?: string;
  license?: string;
  sourceUrl?: string;
};

/**
 * Adds a file the browser has uploaded to a car, after checking it again on the server: the path
 * must be one this server issued for this car and kind, and the downloaded bytes must match the
 * rules (size, magic bytes, MP4 brand, panorama ratio, GLB convention). A rejected file is deleted
 * and the database stays as it was. Staff only.
 *
 * `cover` takes two files (`path` at up to 1920 px, `path640` for the card): the first becomes the
 * first image, the second the car's thumbnail.
 */
export async function attachUpload(
  input: AttachInput,
): Promise<ActionData<UploadError, { warnings: GlbIssue[] }>> {
  const user = await staffOrNull();
  if (!user) return fail("forbidden");

  const carId = z.uuid().safeParse(input?.carId);
  if (!carId.success) return fail("not_found");
  if (!isUploadKind(input.kind)) return fail("bad_kind");
  const kind = input.kind;

  const db = await createServerSupabase();
  const car = await loadCar(db, carId.data);
  if (isFail(car)) return car;

  // Nothing is downloaded until every path is known to be this car's, and unused.
  const paths: string[] = [input.path];
  if (kind === "cover") {
    if (typeof input.path640 !== "string") return fail("missing");
    paths.push(input.path640);
  }
  if (
    new Set(paths).size !== paths.length ||
    !paths.every(
      (p) => typeof p === "string" && isOwnUploadPath(car.id, kind, p),
    )
  )
    return fail("forbidden_path");
  const [path, path640] = paths as [string, string?];

  // A replayed or doubled-up call must not add a second row for a file that is already live, and
  // must not delete it when a later step fails: such a call is refused before anything changes.
  let rows: MediaRow[] = [];
  if (kind === "model") {
    if (ownedPath(car.id, car.glb_url) === path) return fail("forbidden_path");
  } else {
    const listed = await listMedia(db, car.id);
    if (isFail(listed)) return listed;
    rows = listed;
    const inUse = new Set([
      ...rows.map((r) => ownedPath(car.id, r.url)),
      ownedPath(car.id, car.thumbnail_url),
    ]);
    if (paths.some((p) => inUse.has(p))) return fail("forbidden_path");
  }

  const { bucket } = UPLOAD_RULES[kind];
  const admin = createAdminSupabase();
  const checks = await Promise.all(
    paths.map((p) => inspectUpload(admin, kind, p)),
  );
  const rejected = checks.find(isFail);
  if (rejected) {
    await removeObjects(admin, bucket, paths);
    return rejected;
  }
  const warnings = checks.flatMap((c) => (isFail(c) ? [] : c.warnings));
  // What this call has put in Storage and must delete again if a later step fails.
  let uploaded = paths;
  // Set once rows of the gallery may have been rewritten: a failure after that
  // still leaves the public page out of date, so it must be refreshed too.
  let reordered = false;
  const discard = async (result: Fail) => {
    await removeObjects(admin, bucket, uploaded);
    if (reordered) invalidateCar(car.id);
    return result;
  };

  // The cover's 640 copy is renamed to sit next to the main file.
  let thumbnailPath: string | undefined;
  if (kind === "cover") {
    thumbnailPath = thumbnailPathFor(path, path640!);
    if (thumbnailPath !== path640) {
      const { error } = await admin.storage
        .from(bucket)
        .move(path640!, thumbnailPath);
      if (error) return discard(failed("move cover thumbnail", error));
    }
    uploaded = [path, thumbnailPath];
  }

  const url = publicAssetUrl(bucket, path);

  if (kind === "model") {
    const { data, error } = await db
      .from("cars")
      .update({ glb_url: url })
      .eq("id", car.id)
      .select("id");
    if (error) {
      // 23514: the database refuses a model without an allowed licence, author and source.
      return discard(
        error.code === "23514"
          ? fail("license_required")
          : failed("attach model", error),
      );
    }
    if (!data.length) return discard(fail("not_found"));

    // Only now is the previous model unused.
    const previous = ownedPath(car.id, car.glb_url);
    if (previous && previous !== path)
      await removeObjects(admin, bucket, [previous]);

    invalidateCar(car.id);

    const audit = await auditOrFail({
      actorId: user.id,
      action: "model.attach",
      entity: "cars",
      entityId: car.id,
      details: { path },
    });
    if (audit) return audit;
    refresh();
    return { ok: true, data: { warnings } };
  }

  const meta = cleanMeta(input);
  const type = kind === "panorama" || kind === "video" ? kind : "image";

  if (kind === "cover") {
    // The cover goes first; everything else moves down one place.
    reordered = true;
    for (const [index, row] of rows.entries()) {
      const moved = await setSortOrder(db, row.id, index + 1);
      if (moved) return discard(moved);
    }
  }

  const { data: inserted, error: insertError } = await db
    .from("car_media")
    .insert({
      car_id: car.id,
      type,
      url,
      sort_order:
        kind === "cover"
          ? 0
          : rows.length
            ? Math.max(...rows.map((r) => r.sort_order)) + 1
            : 0,
      ...meta,
    })
    .select("id")
    .single();
  if (insertError || !inserted)
    return discard(failed("insert car_media", insertError));

  if (kind === "cover") {
    const { data, error } = await db
      .from("cars")
      .update({ thumbnail_url: publicAssetUrl(bucket, thumbnailPath!) })
      .eq("id", car.id)
      .select("id");
    if (error || !data.length) {
      await db.from("car_media").delete().eq("id", inserted.id);
      return discard(
        error ? failed("save thumbnail", error) : fail("not_found"),
      );
    }
    // Only now is the previous cover's 640 copy unused.
    const previous = ownedPath(car.id, car.thumbnail_url);
    if (previous && previous !== thumbnailPath)
      await removeObjects(admin, bucket, [previous]);
  }

  invalidateCar(car.id);

  const audit = await auditOrFail({
    actorId: user.id,
    action: "media.attach",
    entity: "car_media",
    entityId: inserted.id,
    details: { carId: car.id, kind, path },
  });
  if (audit) return audit;
  refresh();
  return { ok: true, data: { warnings } };
}

// removeMedia and moveMedia ------------------------------------------------------------------

/** Deletes a gallery item and its file. Staff only. */
export async function removeMedia(input: {
  mediaId: string;
}): Promise<ActionData<UploadError, null>> {
  const user = await staffOrNull();
  if (!user) return fail("forbidden");

  const mediaId = z.uuid().safeParse(input?.mediaId);
  if (!mediaId.success) return fail("not_found");

  const db = await createServerSupabase();
  const { data: row, error } = await db
    .from("car_media")
    .select("id, car_id, type, url")
    .eq("id", mediaId.data)
    .maybeSingle();
  if (error) return failed("load car_media", error);
  if (!row) return fail("not_found");

  // A cover has a 640 px copy that is the car's thumbnail: it goes with the cover, and the card
  // must not keep showing it. Cleared before the row goes, so a failure never leaves it public.
  const path = ownedPath(row.car_id, row.url);
  const files = path ? [path] : [];
  if (path && isCoverPath(path)) {
    const car = await loadCar(db, row.car_id);
    if (isFail(car)) return car;
    const thumbnail = ownedPath(car.id, car.thumbnail_url);
    const base = path.slice(0, path.lastIndexOf("."));
    if (thumbnail?.startsWith(`${base}-640.`)) {
      const { data: cleared, error: clearError } = await db
        .from("cars")
        .update({ thumbnail_url: null })
        .eq("id", car.id)
        .select("id");
      if (clearError) return failed("clear thumbnail", clearError);
      if (!cleared.length) return fail("not_found");
      files.push(thumbnail);
    }
  }

  const { data: deleted, error: deleteError } = await db
    .from("car_media")
    .delete()
    .eq("id", row.id)
    .select("id");
  if (deleteError) return failed("delete car_media", deleteError);
  if (!deleted.length) return fail("not_found");

  // The row is gone first: a failed file delete leaves an orphan, never a broken gallery.
  await removeObjects(createAdminSupabase(), "car-media", files);

  invalidateCar(row.car_id);

  const audit = await auditOrFail({
    actorId: user.id,
    action: "media.remove",
    entity: "car_media",
    entityId: row.id,
    details: { carId: row.car_id, type: row.type },
  });
  if (audit) return audit;
  refresh();
  return { ok: true, data: null };
}

/**
 * Corrects the alt text, credit, licence or source link of a gallery item without uploading it
 * again. Only the fields that are given change; they are cleaned exactly as at upload. Staff only.
 */
export async function updateMediaMeta(input: {
  mediaId: string;
  alt?: I18nText;
  credit?: string;
  license?: string;
  sourceUrl?: string;
}): Promise<ActionData<UploadError, null>> {
  const user = await staffOrNull();
  if (!user) return fail("forbidden");

  const mediaId = z.uuid().safeParse(input?.mediaId);
  if (!mediaId.success) return fail("not_found");

  const meta = cleanMeta(input);
  const patch: Partial<Meta> = {};
  if (input.alt !== undefined) patch.alt = meta.alt;
  if (input.credit !== undefined) patch.credit = meta.credit;
  if (input.license !== undefined) patch.license = meta.license;
  if (input.sourceUrl !== undefined) patch.source_url = meta.source_url;
  const fields = Object.keys(patch);
  if (!fields.length) return { ok: true, data: null };

  const db = await createServerSupabase();
  const { data, error } = await db
    .from("car_media")
    .update(patch)
    .eq("id", mediaId.data)
    .select("id, car_id");
  if (error) return failed("update car_media meta", error);
  const row = data[0];
  if (!row) return fail("not_found");

  invalidateCar(row.car_id);

  const audit = await auditOrFail({
    actorId: user.id,
    action: "media.meta",
    entity: "car_media",
    entityId: row.id,
    details: { carId: row.car_id, fields },
  });
  if (audit) return audit;
  refresh();
  return { ok: true, data: null };
}

/** Moves a gallery item one place up or down. Staff only. */
export async function moveMedia(input: {
  mediaId: string;
  direction: "up" | "down";
}): Promise<ActionData<UploadError, null>> {
  const user = await staffOrNull();
  if (!user) return fail("forbidden");

  const mediaId = z.uuid().safeParse(input?.mediaId);
  if (
    !mediaId.success ||
    (input.direction !== "up" && input.direction !== "down")
  )
    return fail("not_found");

  const db = await createServerSupabase();
  const { data: row, error } = await db
    .from("car_media")
    .select("id, car_id")
    .eq("id", mediaId.data)
    .maybeSingle();
  if (error) return failed("load car_media", error);
  if (!row) return fail("not_found");

  const rows = await listMedia(db, row.car_id);
  if (isFail(rows)) return rows;
  const from = rows.findIndex((r) => r.id === row.id);
  const to = input.direction === "up" ? from - 1 : from + 1;
  if (from < 0) return fail("not_found");
  if (to < 0 || to >= rows.length) return { ok: true, data: null };

  const order = rows.slice();
  order.splice(to, 0, order.splice(from, 1)[0]!);
  for (const [index, item] of order.entries()) {
    if (item.sort_order === index) continue;
    const moved = await setSortOrder(db, item.id, index);
    if (moved) {
      // Earlier items may already have moved: the page must not keep the old order.
      invalidateCar(row.car_id);
      return moved;
    }
  }

  invalidateCar(row.car_id);

  const audit = await auditOrFail({
    actorId: user.id,
    action: "media.move",
    entity: "car_media",
    entityId: row.id,
    details: { carId: row.car_id, direction: input.direction },
  });
  if (audit) return audit;
  refresh();
  return { ok: true, data: null };
}
