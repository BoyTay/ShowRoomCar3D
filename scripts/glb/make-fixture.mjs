// Generates the GLB and media fixtures used by the unit tests.
// Run with `npm run glb:fixtures`. Output is deterministic; unchanged files are not rewritten.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const glbDir = path.join(root, "tests/fixtures/glb");
const mediaDir = path.join(root, "tests/fixtures/media");

function writeIfChanged(file, bytes) {
  const next = Buffer.from(bytes);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(next)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  console.log(`wrote ${path.relative(root, file)} (${next.length} bytes)`);
}

async function solidPng(width, height, rgb) {
  const [r, g, b] = rgb;
  return sharp({
    create: { width, height, channels: 3, background: { r, g, b } },
  })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// A unit cube: 8 vertices, 12 triangles.
const POSITIONS = new Float32Array([
  -1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1,
  1, 1,
]);
const INDICES = new Uint16Array([
  0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4,
  7, 0, 7, 3, 1, 2, 6, 1, 6, 5,
]);

async function buildDocument({ materials, texture, camera }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const position = doc
    .createAccessor()
    .setType("VEC3")
    .setArray(POSITIONS)
    .setBuffer(buffer);
  const indices = doc
    .createAccessor()
    .setType("SCALAR")
    .setArray(INDICES)
    .setBuffer(buffer);

  const prims = [];
  for (const [i, name] of materials.entries()) {
    const material = doc.createMaterial(name);
    if (i === 0 && texture) {
      const tex = doc
        .createTexture(`${name}_tex`)
        .setImage(texture)
        .setMimeType("image/png");
      material.setBaseColorTexture(tex);
    }
    prims.push(
      doc
        .createPrimitive()
        .setAttribute("POSITION", position)
        .setIndices(indices)
        .setMaterial(material),
    );
  }
  const mesh = doc.createMesh("car");
  for (const p of prims) mesh.addPrimitive(p);
  const node = doc.createNode("car").setMesh(mesh);
  const scene = doc.createScene("scene").addChild(node);
  if (camera) {
    const cam = doc.createCamera("cam").setType("perspective").setYFov(0.8);
    scene.addChild(doc.createNode("cam").setCamera(cam));
  }
  return doc;
}

async function writeGlb(name, opts, { compress = true } = {}) {
  const doc = await buildDocument(opts);
  if (compress) {
    await MeshoptEncoder.ready;
    await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  }
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  if (compress) io.registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  writeIfChanged(path.join(glbDir, name), await io.writeBinary(doc));
}

const ALL_MATERIALS = ["body_paint", "wheel_rim", "interior_main"];
const png64 = await solidPng(64, 64, [200, 30, 30]);

await writeGlb("ok.glb", { materials: ALL_MATERIALS, texture: png64 });
await writeGlb(
  "no-compression.glb",
  { materials: ALL_MATERIALS, texture: png64 },
  { compress: false },
);
await writeGlb("big-texture.glb", {
  materials: ALL_MATERIALS,
  texture: await solidPng(4096, 16, [30, 30, 200]),
});
await writeGlb("camera.glb", {
  materials: ALL_MATERIALS,
  texture: png64,
  camera: true,
});
await writeGlb("missing-paint.glb", {
  materials: ["wheel_rim", "interior_main"],
  texture: png64,
});

// Media fixtures.
writeIfChanged(
  path.join(mediaDir, "tiny.png"),
  await solidPng(8, 8, [10, 120, 200]),
);
const raw = {
  create: {
    width: 8,
    height: 8,
    channels: 3,
    background: { r: 10, g: 120, b: 200 },
  },
};
writeIfChanged(
  path.join(mediaDir, "tiny.jpg"),
  await sharp(raw).jpeg({ quality: 80 }).toBuffer(),
);
writeIfChanged(
  path.join(mediaDir, "tiny.webp"),
  await sharp(raw).webp({ quality: 80 }).toBuffer(),
);
writeIfChanged(
  path.join(mediaDir, "pano-2x1.jpg"),
  await sharp({
    create: {
      width: 64,
      height: 32,
      channels: 3,
      background: { r: 90, g: 90, b: 90 },
    },
  })
    .jpeg({ quality: 80 })
    .toBuffer(),
);
writeIfChanged(
  path.join(mediaDir, "not-image.bin"),
  Buffer.from("This is not an image, a video or a GLB file.\n"),
);
