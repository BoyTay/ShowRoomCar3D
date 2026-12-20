// Pure TS and erasable syntax only, with no `@/` imports: scripts/ imports this file directly
// through Node's type stripping.

export type MediaKind = "jpeg" | "png" | "webp" | "mp4" | "glb";

function startsWith(
  bytes: Uint8Array,
  offset: number,
  signature: number[],
): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) return false;
  }
  return true;
}

const ascii = (text: string): number[] =>
  Array.from(text, (c) => c.charCodeAt(0));

/**
 * Identifies a file by its magic bytes. File names and browser-supplied MIME types are never
 * consulted. Never throws: unknown or truncated input yields null.
 */
export function sniffMedia(bytes: Uint8Array): MediaKind | null {
  if (startsWith(bytes, 0, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, 0, [0x89, 0x50, 0x4e, 0x47])) return "png";
  if (
    startsWith(bytes, 0, ascii("RIFF")) &&
    startsWith(bytes, 8, ascii("WEBP"))
  ) {
    return "webp";
  }
  if (startsWith(bytes, 4, ascii("ftyp"))) return "mp4";
  if (
    startsWith(bytes, 0, ascii("glTF")) &&
    startsWith(bytes, 4, [2, 0, 0, 0])
  ) {
    return "glb";
  }
  return null;
}
