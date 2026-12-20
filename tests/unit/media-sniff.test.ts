import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readImageSize } from "@/lib/media/image-size";
import { sniffMedia } from "@/lib/media/sniff";

const media = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, "../fixtures/media", name)));
const glb = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, "../fixtures/glb", name)));

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u32le = (n: number) => [
  n & 255,
  (n >> 8) & 255,
  (n >> 16) & 255,
  n >>> 24,
];

function webp(chunk: string, payload: number[]): Uint8Array {
  return Uint8Array.from([
    ...ascii("RIFF"),
    ...u32le(4 + 8 + payload.length),
    ...ascii("WEBP"),
    ...ascii(chunk),
    ...u32le(payload.length),
    ...payload,
  ]);
}

describe("sniffMedia", () => {
  it.each([
    ["tiny.jpg", "jpeg"],
    ["pano-2x1.jpg", "jpeg"],
    ["tiny.png", "png"],
    ["tiny.webp", "webp"],
  ])("detects %s as %s", (file, kind) => {
    expect(sniffMedia(media(file))).toBe(kind);
  });

  it("detects a GLB", () => {
    expect(sniffMedia(glb("ok.glb"))).toBe("glb");
  });

  it("detects mp4 by the ftyp box at offset 4", () => {
    const mp4 = Uint8Array.from([
      ...u32le(0x18).reverse(),
      ...ascii("ftypisom"),
      0,
      0,
      2,
      0,
      ...ascii("isomiso2"),
    ]);
    expect(sniffMedia(mp4)).toBe("mp4");
  });

  it("returns null for non-media bytes", () => {
    expect(sniffMedia(media("not-image.bin"))).toBeNull();
  });

  it("goes by content, not by the file name", () => {
    // tiny.png uploaded as "photo.jpg" is still a PNG.
    expect(sniffMedia(media("tiny.png"))).toBe("png");
  });

  it("rejects a glTF header that is not version 2", () => {
    const v1 = Uint8Array.from([...ascii("glTF"), ...u32le(1), ...u32le(12)]);
    expect(sniffMedia(v1)).toBeNull();
  });

  it("rejects a RIFF container that is not WebP", () => {
    const wav = Uint8Array.from([
      ...ascii("RIFF"),
      ...u32le(4),
      ...ascii("WAVE"),
    ]);
    expect(sniffMedia(wav)).toBeNull();
  });

  it("never throws on empty, truncated or random input", () => {
    expect(sniffMedia(new Uint8Array(0))).toBeNull();
    expect(sniffMedia(Uint8Array.from([0xff]))).toBeNull();
    expect(sniffMedia(Uint8Array.from([0xff, 0xd8]))).toBeNull();
    expect(sniffMedia(Uint8Array.from(ascii("RIFF")))).toBeNull();
    expect(sniffMedia(Uint8Array.from(ascii("glTF")))).toBeNull();
    for (let seed = 1; seed <= 50; seed++) {
      const bytes = new Uint8Array(64);
      let x = seed * 2654435761;
      for (let i = 0; i < bytes.length; i++) {
        x = (x * 1103515245 + 12345) >>> 0;
        bytes[i] = x >>> 24;
      }
      expect(() => sniffMedia(bytes)).not.toThrow();
    }
  });
});

describe("readImageSize", () => {
  it("reads a JPEG panorama", () => {
    expect(readImageSize(media("pano-2x1.jpg"))).toEqual({
      width: 64,
      height: 32,
      format: "jpeg",
    });
  });

  it("reads PNG and lossy WebP fixtures", () => {
    expect(readImageSize(media("tiny.png"))).toEqual({
      width: 8,
      height: 8,
      format: "png",
    });
    expect(readImageSize(media("tiny.webp"))).toEqual({
      width: 8,
      height: 8,
      format: "webp",
    });
  });

  it("reads a PNG saved with a .jpg name by content", () => {
    expect(readImageSize(media("tiny.png"))?.format).toBe("png");
  });

  it("reads lossless (VP8L) WebP", () => {
    // signature 0x2F, then 14-bit (width-1) and 14-bit (height-1), little endian bit packing.
    const w = 300 - 1;
    const h = 200 - 1;
    const bits = w | (h << 14);
    const payload = [
      0x2f,
      bits & 255,
      (bits >> 8) & 255,
      (bits >> 16) & 255,
      bits >>> 24,
      0,
    ];
    expect(readImageSize(webp("VP8L", payload))).toEqual({
      width: 300,
      height: 200,
      format: "webp",
    });
  });

  it("reads extended (VP8X) WebP", () => {
    const w = 4096 - 1;
    const h = 2048 - 1;
    const payload = [
      0,
      0,
      0,
      0,
      w & 255,
      (w >> 8) & 255,
      w >> 16,
      h & 255,
      (h >> 8) & 255,
      h >> 16,
    ];
    expect(readImageSize(webp("VP8X", payload))).toEqual({
      width: 4096,
      height: 2048,
      format: "webp",
    });
  });

  it("reads a progressive JPEG (SOF2) after skipping other segments", () => {
    const jpeg = Uint8Array.from([
      0xff,
      0xd8,
      0xff,
      0xe0,
      0x00,
      0x04,
      0x4a,
      0x46, // APP0 with a 2 byte payload
      0xff,
      0xc4,
      0x00,
      0x03,
      0x00, // DHT must not be mistaken for a SOF marker
      0xff,
      0xc2,
      0x00,
      0x0b,
      0x08,
      0x01,
      0x2c,
      0x01,
      0x90,
      0x01,
      0x01,
      0x11,
      0x00, // 400x300
    ]);
    expect(readImageSize(jpeg)).toEqual({
      width: 400,
      height: 300,
      format: "jpeg",
    });
  });

  it("returns null for unknown, truncated or garbage input", () => {
    expect(readImageSize(media("not-image.bin"))).toBeNull();
    expect(readImageSize(new Uint8Array(0))).toBeNull();
    expect(readImageSize(media("tiny.png").subarray(0, 20))).toBeNull();
    expect(readImageSize(media("pano-2x1.jpg").subarray(0, 12))).toBeNull();
    expect(readImageSize(media("tiny.webp").subarray(0, 25))).toBeNull();
    expect(readImageSize(Uint8Array.from([0xff, 0xd8, 0xff]))).toBeNull();
    expect(readImageSize(webp("VP8X", [0, 0]))).toBeNull();
  });

  it("returns null for a JPEG whose segment length runs past the end", () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 0x00]);
    expect(readImageSize(jpeg)).toBeNull();
  });

  it("returns null for zero-sized images", () => {
    const png = media("tiny.png").slice();
    png.fill(0, 16, 24); // zero width and height in IHDR
    expect(readImageSize(png)).toBeNull();
  });
});
