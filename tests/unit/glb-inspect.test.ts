import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_GLB_BYTES,
  MAX_TEXTURE_SIZE,
  RECOMMENDED_MATERIALS,
  REQUIRED_MATERIALS,
  inspectGlb,
} from "@/lib/glb/inspect";

const fixture = (dir: string, name: string) =>
  new Uint8Array(readFileSync(join(__dirname, "../fixtures", dir, name)));
const glb = (name: string) => fixture("glb", name);

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u32le = (n: number) => [
  n & 255,
  (n >> 8) & 255,
  (n >> 16) & 255,
  n >>> 24,
];

function glbWithJson(json: string): Uint8Array {
  const body = new TextEncoder().encode(json);
  const padded = Math.ceil(body.length / 4) * 4;
  const out = new Uint8Array(12 + 8 + padded);
  out.set([...ascii("glTF"), ...u32le(2), ...u32le(out.length)]);
  out.set([...u32le(padded), ...ascii("JSON")], 12);
  out.fill(0x20, 20);
  out.set(body, 20);
  return out;
}

const codes = (issues: { code: string }[]) => issues.map((i) => i.code);

describe("constants", () => {
  it("match the SRS conventions", () => {
    expect(MAX_GLB_BYTES).toBe(10 * 1024 * 1024);
    expect(MAX_TEXTURE_SIZE).toBe(2048);
    expect(REQUIRED_MATERIALS).toEqual(["body_paint"]);
    expect(RECOMMENDED_MATERIALS).toEqual(["wheel_rim", "interior_main"]);
  });
});

describe("inspectGlb", () => {
  it("accepts a conforming model", () => {
    const report = inspectGlb(glb("ok.glb"));
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.stats.compression).toBe("meshopt");
    expect(report.stats.materials).toContain("body_paint");
    expect(report.stats.meshes).toBe(1);
    expect(report.stats.maxTextureSize).toBe(64);
    expect(report.stats.bytes).toBe(glb("ok.glb").length);
  });

  it("flags a model without mesh compression", () => {
    const report = inspectGlb(glb("no-compression.glb"));
    expect(report.ok).toBe(false);
    expect(codes(report.errors)).toEqual(["no_compression"]);
    expect(report.stats.compression).toBeNull();
  });

  it("flags oversized textures with their dimensions", () => {
    const report = inspectGlb(glb("big-texture.glb"));
    expect(report.ok).toBe(false);
    expect(report.errors).toEqual([
      { code: "texture_too_large", detail: "4096x16" },
    ]);
    expect(report.stats.maxTextureSize).toBe(4096);
  });

  it("flags a texture that is a link to another host", () => {
    const report = inspectGlb(glb("external-uri.glb"));
    expect(report.ok).toBe(false);
    expect(report.errors).toEqual([{ code: "external_resource" }]);
  });

  it("flags a buffer or a data: URI image that lives outside the BIN chunk", () => {
    const base = {
      asset: { version: "2.0" },
      extensionsUsed: ["EXT_meshopt_compression"],
      materials: [{ name: "body_paint" }],
    };
    const buffer = inspectGlb(
      glbWithJson(
        JSON.stringify({
          ...base,
          buffers: [{ byteLength: 10, uri: "https://example.com/a.bin" }],
        }),
      ),
    );
    expect(buffer.errors).toEqual([{ code: "external_resource" }]);

    const data = inspectGlb(
      glbWithJson(
        JSON.stringify({
          ...base,
          images: [{ uri: "data:image/png;base64,iVBORw0KGgo=" }],
        }),
      ),
    );
    expect(data.errors).toEqual([{ code: "external_resource" }]);
  });

  it("flags an embedded texture whose size cannot be read", () => {
    const report = inspectGlb(glb("unreadable-texture.glb"));
    expect(report.ok).toBe(false);
    expect(report.errors).toEqual([
      { code: "texture_unreadable", detail: "image/ktx2" },
    ]);
  });

  it("flags cameras", () => {
    const report = inspectGlb(glb("camera.glb"));
    expect(report.ok).toBe(false);
    expect(codes(report.errors)).toEqual(["has_camera"]);
  });

  it("flags a missing body_paint material as an error", () => {
    const report = inspectGlb(glb("missing-paint.glb"));
    expect(report.ok).toBe(false);
    expect(report.errors).toEqual([
      { code: "missing_material", detail: "body_paint" },
    ]);
    expect(report.warnings).toEqual([]);
  });

  it("only warns about missing recommended materials and detects draco and lights", () => {
    const report = inspectGlb(
      glbWithJson(
        JSON.stringify({
          asset: { version: "2.0" },
          extensionsUsed: ["KHR_draco_mesh_compression", "KHR_lights_punctual"],
          extensions: { KHR_lights_punctual: { lights: [{ type: "point" }] } },
          materials: [{ name: "body_paint" }],
          meshes: [{ primitives: [] }],
        }),
      ),
    );
    expect(report.stats.compression).toBe("draco");
    expect(codes(report.errors)).toEqual(["has_light"]);
    expect(report.warnings).toEqual([
      { code: "missing_material", detail: "wheel_rim" },
      { code: "missing_material", detail: "interior_main" },
    ]);
  });

  it("rejects an image file", () => {
    const report = inspectGlb(fixture("media", "tiny.jpg"));
    expect(report.ok).toBe(false);
    expect(codes(report.errors)).toEqual(["not_glb"]);
  });

  it("rejects a file over the size limit", () => {
    const bytes = new Uint8Array(MAX_GLB_BYTES + 1);
    bytes.set([...ascii("glTF"), ...u32le(2), ...u32le(bytes.length)]);
    const report = inspectGlb(bytes);
    expect(report.ok).toBe(false);
    expect(codes(report.errors)).toEqual(["too_large"]);
    expect(report.stats.bytes).toBe(MAX_GLB_BYTES + 1);
  });

  describe("hostile input", () => {
    const notGlb = (bytes: Uint8Array) => {
      const report = inspectGlb(bytes);
      expect(report.ok).toBe(false);
      expect(codes(report.errors)).toEqual(["not_glb"]);
    };

    it("handles empty and truncated headers", () => {
      notGlb(new Uint8Array(0));
      notGlb(Uint8Array.from(ascii("glTF")));
      notGlb(glb("ok.glb").subarray(0, 11));
      notGlb(glb("ok.glb").subarray(0, 19));
    });

    it("handles a JSON chunk whose length runs past the end", () => {
      const bytes = glb("ok.glb").slice();
      new DataView(bytes.buffer).setUint32(12, 0x7fffffff, true);
      notGlb(bytes);
    });

    it("handles a file cut off in the middle of the JSON chunk", () => {
      notGlb(glb("ok.glb").subarray(0, 100));
    });

    it("handles a JSON chunk that is not JSON or not an object", () => {
      notGlb(glbWithJson("{not json"));
      notGlb(glbWithJson("[1,2,3]"));
      notGlb(glbWithJson("null"));
    });

    it("handles a first chunk that is not JSON", () => {
      const bytes = glb("ok.glb").slice();
      bytes.set(ascii("BIN\0"), 16);
      notGlb(bytes);
    });

    it("handles garbage after a valid header", () => {
      const bytes = new Uint8Array(256);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 73 + 41) & 255;
      bytes.set([...ascii("glTF"), ...u32le(2), ...u32le(bytes.length)]);
      notGlb(bytes);
    });

    it("tolerates wrongly typed fields and out of range buffer views", () => {
      const report = inspectGlb(
        glbWithJson(
          JSON.stringify({
            asset: { version: "2.0" },
            extensionsUsed: "EXT_meshopt_compression",
            materials: [null, 7, { name: 5 }, { name: "body_paint" }],
            meshes: {},
            images: [
              null,
              { bufferView: 99 },
              { bufferView: "x" },
              { uri: "a.png" },
            ],
            bufferViews: [{ buffer: 0, byteOffset: 1e12, byteLength: 1e12 }],
            nodes: [null, { camera: "x" }],
          }),
        ),
      );
      expect(report.stats.materials).toEqual(["body_paint"]);
      expect(report.stats.maxTextureSize).toBe(0);
      // A node that references a camera at all is rejected, even if the reference is malformed;
      // images that cannot be located or measured are rejected too, reported once.
      expect(report.errors).toEqual([
        { code: "no_compression" },
        { code: "has_camera" },
        { code: "external_resource" },
        { code: "texture_unreadable", detail: "unknown" },
      ]);
    });

    it("rejects images whose buffer view points outside the BIN chunk", () => {
      const report = inspectGlb(
        glbWithJson(
          JSON.stringify({
            asset: { version: "2.0" },
            extensionsUsed: ["EXT_meshopt_compression"],
            materials: [{ name: "body_paint" }],
            images: [{ bufferView: 0 }],
            bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 100 }],
          }),
        ),
      );
      expect(report.stats.maxTextureSize).toBe(0);
      expect(report.errors).toEqual([
        { code: "texture_unreadable", detail: "unknown" },
      ]);
    });
  });
});
