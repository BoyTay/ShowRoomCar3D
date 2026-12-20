// Pure TS and erasable syntax only (no wasm, no `@gltf-transform/*`, no `@/` imports): this runs
// in route handlers and Server Actions, and scripts/ imports it directly through Node's type
// stripping.
import { readImageSize } from "../media/image-size.ts";

export const MAX_GLB_BYTES = 10 * 1024 * 1024;
export const MAX_TEXTURE_SIZE = 2048;
export const REQUIRED_MATERIALS = ["body_paint"];
export const RECOMMENDED_MATERIALS = ["wheel_rim", "interior_main"];

export type GlbIssueCode =
  | "not_glb"
  | "too_large"
  | "no_compression"
  | "has_camera"
  | "has_light"
  | "texture_too_large"
  | "texture_unreadable"
  | "external_resource"
  | "missing_material";

export type GlbIssue = { code: GlbIssueCode; detail?: string };

export type GlbReport = {
  ok: boolean;
  errors: GlbIssue[];
  warnings: GlbIssue[];
  stats: {
    bytes: number;
    meshes: number;
    materials: string[];
    maxTextureSize: number;
    compression: "meshopt" | "draco" | null;
  };
};

const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];
const asRecords = (value: unknown): Json[] => asArray(value).filter(isRecord);
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

function emptyReport(bytes: number): GlbReport {
  return {
    ok: false,
    errors: [],
    warnings: [],
    stats: {
      bytes,
      meshes: 0,
      materials: [],
      maxTextureSize: 0,
      compression: null,
    },
  };
}

function fail(bytes: number, code: GlbIssueCode): GlbReport {
  const report = emptyReport(bytes);
  report.errors.push({ code });
  return report;
}

/** Splits a GLB container into its JSON document and optional BIN chunk, or null if malformed. */
function parseContainer(
  bytes: Uint8Array,
): { json: Json; bin: Uint8Array | null } | null {
  if (bytes.length < 20) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2)
    return null;
  const declared = view.getUint32(8, true);
  if (declared > bytes.length) return null;

  let json: Json | null = null;
  let bin: Uint8Array | null = null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (length > bytes.length - start) return null;
    if (offset === 12 && type !== CHUNK_JSON) return null;
    if (type === CHUNK_JSON && json === null) {
      try {
        const parsed: unknown = JSON.parse(
          new TextDecoder("utf-8", { fatal: true }).decode(
            bytes.subarray(start, start + length),
          ),
        );
        if (!isRecord(parsed)) return null;
        json = parsed;
      } catch {
        return null;
      }
    } else if (type === CHUNK_BIN && bin === null) {
      bin = bytes.subarray(start, start + length);
    }
    offset = start + length;
    // Chunks are 4-byte aligned; tolerate a producer that forgot the final padding.
    offset = Math.ceil(offset / 4) * 4;
  }
  return json ? { json, bin } : null;
}

/** Pixel size of the image stored in the BIN chunk at `image.bufferView`, or null if unreadable. */
function embeddedImageSize(
  image: Json,
  views: unknown[],
  bin: Uint8Array | null,
): { width: number; height: number } | null {
  if (!bin || !isCount(image.bufferView)) return null;
  const view = views[image.bufferView];
  if (!isRecord(view)) return null;
  // Only buffer 0 without a uri is the embedded BIN chunk.
  if (view.buffer !== undefined && view.buffer !== 0) return null;
  const start = view.byteOffset === undefined ? 0 : view.byteOffset;
  const length = view.byteLength;
  if (
    !isCount(start) ||
    !isCount(length) ||
    start > bin.length ||
    length > bin.length - start
  )
    return null;
  return readImageSize(bin.subarray(start, start + length));
}

/** True when an image or buffer points outside the file (`uri`: a link or a data: URI). */
function hasExternalResource(json: Json): boolean {
  return [...asRecords(json.images), ...asRecords(json.buffers)].some(
    (resource) => resource.uri !== undefined,
  );
}

function hasCamera(json: Json): boolean {
  return (
    asArray(json.cameras).length > 0 ||
    asRecords(json.nodes).some((n) => n.camera !== undefined)
  );
}

function hasLight(json: Json): boolean {
  const lights = isRecord(json.extensions)
    ? json.extensions.KHR_lights_punctual
    : undefined;
  if (isRecord(lights) && asArray(lights.lights).length > 0) return true;
  return asRecords(json.nodes).some(
    (n) =>
      isRecord(n.extensions) && n.extensions.KHR_lights_punctual !== undefined,
  );
}

function detectCompression(json: Json): "meshopt" | "draco" | null {
  const used = [
    ...asArray(json.extensionsUsed),
    ...asArray(json.extensionsRequired),
  ];
  if (used.includes("EXT_meshopt_compression")) return "meshopt";
  if (used.includes("KHR_draco_mesh_compression")) return "draco";
  return null;
}

/**
 * Checks a GLB against the showroom model conventions (SRS 8.3) without decoding any geometry.
 * Never throws: truncated, malformed or hostile input produces a `not_glb` error.
 */
export function inspectGlb(bytes: Uint8Array): GlbReport {
  const total = bytes.length;
  if (
    total < 8 ||
    bytes[0] !== 0x67 || // g
    bytes[1] !== 0x6c || // l
    bytes[2] !== 0x54 || // T
    bytes[3] !== 0x46 || // F
    bytes[4] !== 2 ||
    bytes[5] !== 0 ||
    bytes[6] !== 0 ||
    bytes[7] !== 0
  ) {
    return fail(total, "not_glb");
  }
  if (total > MAX_GLB_BYTES) return fail(total, "too_large");

  const container = parseContainer(bytes);
  if (!container) return fail(total, "not_glb");
  const { json, bin } = container;

  const report = emptyReport(total);
  const { errors, warnings, stats } = report;

  stats.meshes = asArray(json.meshes).length;
  stats.materials = asRecords(json.materials)
    .map((m) => m.name)
    .filter((name): name is string => typeof name === "string");
  stats.compression = detectCompression(json);

  if (!stats.compression) errors.push({ code: "no_compression" });
  if (hasCamera(json)) errors.push({ code: "has_camera" });
  if (hasLight(json)) errors.push({ code: "has_light" });

  // A GLB must carry everything itself: a uri would make every visitor's browser fetch from a
  // host the uploader chose, and would hide the texture size from the check below.
  if (hasExternalResource(json)) errors.push({ code: "external_resource" });

  const views = asArray(json.bufferViews);
  const seen = new Set<string>();
  for (const image of asRecords(json.images)) {
    if (image.uri !== undefined) continue; // already reported as external_resource
    const size = embeddedImageSize(image, views, bin);
    if (!size) {
      // Formats readImageSize cannot measure (KTX2, AVIF) could hide an oversized texture.
      const mime =
        typeof image.mimeType === "string" ? image.mimeType.slice(0, 50) : "";
      const detail = mime || "unknown";
      if (!seen.has(`unreadable:${detail}`)) {
        seen.add(`unreadable:${detail}`);
        errors.push({ code: "texture_unreadable", detail });
      }
      continue;
    }
    const { width, height } = size;
    stats.maxTextureSize = Math.max(stats.maxTextureSize, width, height);
    if (width > MAX_TEXTURE_SIZE || height > MAX_TEXTURE_SIZE) {
      const detail = `${width}x${height}`;
      if (!seen.has(detail)) {
        seen.add(detail);
        errors.push({ code: "texture_too_large", detail });
      }
    }
  }

  for (const name of REQUIRED_MATERIALS) {
    if (!stats.materials.includes(name))
      errors.push({ code: "missing_material", detail: name });
  }
  for (const name of RECOMMENDED_MATERIALS) {
    if (!stats.materials.includes(name))
      warnings.push({ code: "missing_material", detail: name });
  }

  report.ok = errors.length === 0;
  return report;
}
