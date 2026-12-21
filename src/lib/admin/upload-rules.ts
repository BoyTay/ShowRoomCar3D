// Pure and import-light: the upload field (browser) and the Server Actions share these rules.
import type { MediaKind } from "@/lib/media/sniff";

export type UploadKind = "model" | "cover" | "image" | "panorama" | "video";

export type UploadRule = {
  bucket: "car-models" | "car-media";
  /** Extensions accepted in the file name (lower case, `jpeg` allowed and stored as `jpg`). */
  exts: string[];
  /** What the bytes must be, judged by magic bytes. */
  kinds: MediaKind[];
  maxBytes: number;
};

const MB = 1024 * 1024;
const IMAGE_EXTS = ["jpg", "jpeg", "webp"];
const IMAGE_KINDS: MediaKind[] = ["jpeg", "webp"];

export const UPLOAD_RULES: Record<UploadKind, UploadRule> = {
  model: {
    bucket: "car-models",
    exts: ["glb"],
    kinds: ["glb"],
    maxBytes: 10 * MB,
  },
  cover: {
    bucket: "car-media",
    exts: IMAGE_EXTS,
    kinds: IMAGE_KINDS,
    maxBytes: 5 * MB,
  },
  image: {
    bucket: "car-media",
    exts: IMAGE_EXTS,
    kinds: IMAGE_KINDS,
    maxBytes: 5 * MB,
  },
  panorama: {
    bucket: "car-media",
    exts: IMAGE_EXTS,
    kinds: IMAGE_KINDS,
    maxBytes: 10 * MB,
  },
  video: {
    bucket: "car-media",
    exts: ["mp4"],
    kinds: ["mp4"],
    maxBytes: 30 * MB,
  },
};

export type UploadError =
  | "forbidden"
  | "not_found"
  | "bad_kind"
  | "bad_ext"
  | "too_large"
  | "forbidden_path"
  | "missing"
  | "bad_type"
  | "bad_ratio"
  | "invalid_glb"
  | "license_required"
  | "failed";

export function isUploadKind(value: unknown): value is UploadKind {
  return typeof value === "string" && Object.hasOwn(UPLOAD_RULES, value);
}

export type UploadRequestResult =
  | { ok: true; kind: UploadKind; ext: string }
  | { ok: false; error: "bad_kind" | "bad_ext" | "too_large" };

/**
 * Checks what a client asks to upload. Only the extension of the file name is used (the name
 * itself never reaches the storage path); the bytes are checked again after the upload.
 */
export function validateUploadRequest(input: {
  kind: string;
  filename: string;
  size: number;
}): UploadRequestResult {
  if (!isUploadKind(input.kind)) return { ok: false, error: "bad_kind" };
  const rule = UPLOAD_RULES[input.kind];

  const dot = input.filename.lastIndexOf(".");
  const ext = dot < 0 ? "" : input.filename.slice(dot + 1).toLowerCase();
  if (!rule.exts.includes(ext)) return { ok: false, error: "bad_ext" };

  if (
    !Number.isFinite(input.size) ||
    input.size < 0 ||
    input.size > rule.maxBytes
  )
    return { ok: false, error: "too_large" };

  return { ok: true, kind: input.kind, ext: ext === "jpeg" ? "jpg" : ext };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Storage path chosen by the server: `cars/{carId}/{kind}/{id}.{ext}`. */
export function buildObjectPath(
  carId: string,
  kind: UploadKind,
  ext: string,
  id: string = crypto.randomUUID(),
): string {
  if (!UUID.test(carId))
    throw new Error("buildObjectPath: carId is not a UUID");
  if (!/^[a-z0-9]+$/.test(ext) || !/^[A-Za-z0-9-]+$/.test(id))
    throw new Error("buildObjectPath: bad extension or id");
  return `cars/${carId}/${kind}/${id}.${ext}`;
}

/**
 * True only for a path the server could have handed out for this car and kind: the exact
 * prefix, one flat file name, an accepted extension. No `..`, no extra segments.
 */
export function isOwnUploadPath(
  carId: string,
  kind: UploadKind,
  path: string,
): boolean {
  if (!UUID.test(carId)) return false;
  const prefix = `cars/${carId}/${kind}/`;
  if (!path.startsWith(prefix)) return false;
  const match = /^([A-Za-z0-9-]{1,64})\.([a-z0-9]+)$/.exec(
    path.slice(prefix.length),
  );
  return !!match && UPLOAD_RULES[kind].exts.includes(match[2]!);
}

/** The ftyp major brands of ISO base media (MP4) files. QuickTime ("qt  ") and HEIC are not. */
const MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "dash",
]);

/** Whether the ftyp box of `bytes` names an MP4 major brand. The caller has sniffed "mp4" already. */
export function isMp4Brand(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  const brand = String.fromCharCode(
    bytes[8]!,
    bytes[9]!,
    bytes[10]!,
    bytes[11]!,
  );
  return MP4_BRANDS.has(brand);
}

const CONTENT_TYPES: Record<string, string> = {
  glb: "model/gltf-binary",
  mp4: "video/mp4",
  jpg: "image/jpeg",
  webp: "image/webp",
};

/** The Content-Type the browser sends with an object (Storage checks it against the bucket). */
export function contentTypeFor(ext: string): string {
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

/**
 * Extra options for `uploadToSignedUrl`. GLB objects get a one-year cache lifetime (their path
 * holds a fresh UUID, so a replaced model is a new URL); other kinds keep the Storage default.
 */
export function uploadOptionsFor(kind: UploadKind): { cacheControl?: string } {
  return kind === "model" ? { cacheControl: "31536000" } : {};
}
