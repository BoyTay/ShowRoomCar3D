import { describe, expect, it } from "vitest";
import {
  buildObjectPath,
  contentTypeFor,
  isOwnUploadPath,
  isMp4Brand,
  UPLOAD_RULES,
  uploadOptionsFor,
  validateUploadRequest,
} from "@/lib/admin/upload-rules";

const CAR = "00000000-0000-4000-8000-0000000000c1";
const OTHER_CAR = "00000000-0000-4000-8000-0000000000c2";
const MB = 1024 * 1024;

describe("UPLOAD_RULES", () => {
  it("matches the SRS limits", () => {
    expect(UPLOAD_RULES.model).toMatchObject({
      bucket: "car-models",
      exts: ["glb"],
      kinds: ["glb"],
      maxBytes: 10 * MB,
    });
    expect(UPLOAD_RULES.cover.maxBytes).toBe(5 * MB);
    expect(UPLOAD_RULES.image.maxBytes).toBe(5 * MB);
    expect(UPLOAD_RULES.panorama.maxBytes).toBe(10 * MB);
    expect(UPLOAD_RULES.video).toMatchObject({
      bucket: "car-media",
      exts: ["mp4"],
      kinds: ["mp4"],
      maxBytes: 30 * MB,
    });
    for (const kind of ["cover", "image", "panorama"] as const) {
      expect(UPLOAD_RULES[kind].bucket).toBe("car-media");
      expect(UPLOAD_RULES[kind].kinds).toEqual(["jpeg", "webp"]);
    }
  });
});

describe("validateUploadRequest", () => {
  it("accepts a model and lower-cases the extension", () => {
    expect(
      validateUploadRequest({ kind: "model", filename: "car.GLB", size: 1 }),
    ).toEqual({ ok: true, kind: "model", ext: "glb" });
  });

  it("rejects extensions outside the kind", () => {
    expect(
      validateUploadRequest({ kind: "model", filename: "car.exe", size: 1 }),
    ).toEqual({ ok: false, error: "bad_ext" });
    expect(
      validateUploadRequest({ kind: "image", filename: "a.png", size: 1 }),
    ).toEqual({ ok: false, error: "bad_ext" });
    expect(
      validateUploadRequest({ kind: "image", filename: "noext", size: 1 }),
    ).toEqual({ ok: false, error: "bad_ext" });
    expect(
      validateUploadRequest({ kind: "image", filename: "a.jpg.", size: 1 }),
    ).toEqual({ ok: false, error: "bad_ext" });
  });

  it("rejects a file over the limit of its kind", () => {
    expect(
      validateUploadRequest({
        kind: "video",
        filename: "a.mp4",
        size: 30 * MB + 1,
      }),
    ).toEqual({ ok: false, error: "too_large" });
    expect(
      validateUploadRequest({
        kind: "video",
        filename: "a.mp4",
        size: 30 * MB,
      }),
    ).toMatchObject({ ok: true });
    expect(
      validateUploadRequest({ kind: "image", filename: "a.jpg", size: NaN }),
    ).toEqual({ ok: false, error: "too_large" });
    expect(
      validateUploadRequest({ kind: "image", filename: "a.jpg", size: -1 }),
    ).toEqual({ ok: false, error: "too_large" });
  });

  it("rejects an unknown kind", () => {
    expect(
      validateUploadRequest({ kind: "script", filename: "a.js", size: 1 }),
    ).toEqual({ ok: false, error: "bad_kind" });
    expect(
      validateUploadRequest({ kind: "toString", filename: "a.jpg", size: 1 }),
    ).toEqual({ ok: false, error: "bad_kind" });
  });

  it("normalises jpeg to jpg and ignores directories in the name", () => {
    expect(
      validateUploadRequest({
        kind: "image",
        filename: "../../x.jpeg",
        size: 1,
      }),
    ).toEqual({ ok: true, kind: "image", ext: "jpg" });
  });
});

describe("buildObjectPath", () => {
  it("builds cars/{carId}/{kind}/{id}.{ext}", () => {
    expect(buildObjectPath(CAR, "image", "jpg", "id1")).toBe(
      `cars/${CAR}/image/id1.jpg`,
    );
  });

  it("generates a unique id by default", () => {
    const a = buildObjectPath(CAR, "model", "glb");
    const b = buildObjectPath(CAR, "model", "glb");
    expect(a).not.toBe(b);
    expect(a).toMatch(new RegExp(`^cars/${CAR}/model/[0-9a-f-]{36}\\.glb$`));
  });

  it("throws when the car id is not a UUID", () => {
    expect(() => buildObjectPath("../x", "image", "jpg", "id1")).toThrow();
  });
});

describe("isOwnUploadPath", () => {
  const ok = (path: string, kind: "image" | "model" = "image") =>
    isOwnUploadPath(CAR, kind, path);

  it("accepts a path under the car and kind prefix", () => {
    expect(ok(`cars/${CAR}/image/abc-123.webp`)).toBe(true);
    expect(ok(`cars/${CAR}/model/abc-123.glb`, "model")).toBe(true);
  });

  it("rejects other cars, other kinds, traversal and extra segments", () => {
    expect(ok(`cars/${OTHER_CAR}/image/abc.webp`)).toBe(false);
    expect(ok(`cars/${CAR}/video/abc.webp`)).toBe(false);
    expect(ok(`cars/${CAR}/image/../../${OTHER_CAR}/image/abc.webp`)).toBe(
      false,
    );
    expect(ok(`cars/${CAR}/image/sub/abc.webp`)).toBe(false);
    expect(ok(`cars/${CAR}/image/..%2Fabc.webp`)).toBe(false);
    expect(ok(`/cars/${CAR}/image/abc.webp`)).toBe(false);
    expect(ok(`cars/${CAR}/image/abc.exe`)).toBe(false);
    expect(ok(`cars/${CAR}/image/abc`)).toBe(false);
    expect(ok(`cars/${CAR}/image/`)).toBe(false);
    expect(ok("")).toBe(false);
  });
});

describe("isMp4Brand", () => {
  const ftyp = (brand: string) =>
    Uint8Array.from([
      0,
      0,
      0,
      0x18,
      ...Array.from("ftyp", (c) => c.charCodeAt(0)),
      ...Array.from(brand, (c) => c.charCodeAt(0)),
      0,
      0,
      0,
      0,
    ]);

  it("accepts MP4 major brands", () => {
    for (const brand of ["isom", "iso2", "mp41", "mp42", "avc1", "dash"])
      expect(isMp4Brand(ftyp(brand))).toBe(true);
  });

  it("rejects QuickTime, HEIC and truncated files", () => {
    expect(isMp4Brand(ftyp("qt  "))).toBe(false);
    expect(isMp4Brand(ftyp("heic"))).toBe(false);
    expect(isMp4Brand(new Uint8Array(8))).toBe(false);
  });
});

describe("contentTypeFor", () => {
  it("returns the type the browser must upload with", () => {
    expect(contentTypeFor("glb")).toBe("model/gltf-binary");
    expect(contentTypeFor("mp4")).toBe("video/mp4");
    expect(contentTypeFor("webp")).toBe("image/webp");
    expect(contentTypeFor("webp")).toBe("image/webp");
    expect(contentTypeFor("jpg")).toBe("image/jpeg");
    expect(contentTypeFor("webp")).toBe("image/webp");
  });
});

describe("uploadOptionsFor", () => {
  it("gives GLB models a one-year cache lifetime", () => {
    expect(uploadOptionsFor("model")).toEqual({ cacheControl: "31536000" });
  });

  it("leaves other kinds on the Storage default", () => {
    for (const kind of ["cover", "image", "panorama", "video"] as const)
      expect(uploadOptionsFor(kind)).toEqual({});
  });
});
