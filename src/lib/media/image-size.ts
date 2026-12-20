// Pure TS and erasable syntax only, with no `@/` imports: scripts/ imports this file directly
// through Node's type stripping.

export type ImageSize = {
  width: number;
  height: number;
  format: "jpeg" | "png" | "webp";
};

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let out = "";
  for (let i = 0; i < length; i++)
    out += String.fromCharCode(bytes[offset + i] ?? 0);
  return out;
}

const u16be = (b: Uint8Array, o: number) =>
  ((b[o] ?? 0) << 8) | (b[o + 1] ?? 0);
const u24le = (b: Uint8Array, o: number) =>
  (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16);
const u32be = (b: Uint8Array, o: number) =>
  (((b[o] ?? 0) << 24) |
    ((b[o + 1] ?? 0) << 16) |
    ((b[o + 2] ?? 0) << 8) |
    (b[o + 3] ?? 0)) >>>
  0;

function result(
  width: number,
  height: number,
  format: ImageSize["format"],
): ImageSize | null {
  return width > 0 && height > 0 ? { width, height, format } : null;
}

function readPng(bytes: Uint8Array): ImageSize | null {
  // 8 byte signature, then the IHDR chunk: length, "IHDR", width, height.
  if (bytes.length < 24 || ascii(bytes, 12, 4) !== "IHDR") return null;
  return result(u32be(bytes, 16), u32be(bytes, 20), "png");
}

function readJpeg(bytes: Uint8Array): ImageSize | null {
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return null;
    let marker = bytes[i + 1] ?? 0;
    // Fill bytes: any number of 0xFF may precede a marker.
    while (marker === 0xff && i + 2 < bytes.length) {
      i++;
      marker = bytes[i + 1] ?? 0;
    }
    // Stand-alone markers carry no length: TEM, RSTn, SOI, EOI.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      if (marker === 0xd9) return null;
      i += 2;
      continue;
    }
    const length = u16be(bytes, i + 2);
    if (length < 2) return null;
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      // length(2) precision(1) height(2) width(2)
      if (i + 9 > bytes.length) return null;
      return result(u16be(bytes, i + 7), u16be(bytes, i + 5), "jpeg");
    }
    i += 2 + length;
  }
  return null;
}

function readWebp(bytes: Uint8Array): ImageSize | null {
  if (bytes.length < 16) return null;
  const chunk = ascii(bytes, 12, 4);
  if (chunk === "VP8X") {
    if (bytes.length < 30) return null;
    // flags(1) reserved(3) canvas width-1 (24 bit) canvas height-1 (24 bit)
    return result(u24le(bytes, 24) + 1, u24le(bytes, 27) + 1, "webp");
  }
  if (chunk === "VP8L") {
    if (bytes.length < 25) return null;
    if (bytes[20] !== 0x2f) return null;
    const bits =
      ((bytes[21] ?? 0) |
        ((bytes[22] ?? 0) << 8) |
        ((bytes[23] ?? 0) << 16) |
        ((bytes[24] ?? 0) << 24)) >>>
      0;
    return result((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1, "webp");
  }
  if (chunk === "VP8 ") {
    if (bytes.length < 30) return null;
    // 3 byte frame tag, start code 9D 01 2A, then 14 bit width and height (+ 2 bit scale each).
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a)
      return null;
    const width = ((bytes[26] ?? 0) | ((bytes[27] ?? 0) << 8)) & 0x3fff;
    const height = ((bytes[28] ?? 0) | ((bytes[29] ?? 0) << 8)) & 0x3fff;
    return result(width, height, "webp");
  }
  return null;
}

/**
 * Reads pixel dimensions from the header of a PNG, JPEG or WebP without decoding it.
 * Never throws: unknown, truncated or malformed input yields null.
 */
export function readImageSize(bytes: Uint8Array): ImageSize | null {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return readPng(bytes);
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return readJpeg(bytes);
  }
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 4) === "WEBP"
  ) {
    return readWebp(bytes);
  }
  return null;
}
