// Normalises a car model for the showroom (SRS 8.3): dedup, prune, drop cameras and lights,
// rename materials, WebP textures <= 2048, meshopt compression, then checks the result.
// Usage: npm run glb:optimize -- <in.glb|in.gltf> <out.glb> [--map body_paint=<old name>] [--list]
import fs from "node:fs";
import path from "node:path";
import { NodeIO, PropertyType } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  textureCompress,
} from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
// Node 24 strips the types, so the same inspector runs here and in the app.
import { inspectGlb, MAX_TEXTURE_SIZE } from "../../src/lib/glb/inspect.ts";

const USAGE = `Cách dùng: npm run glb:optimize -- <in.glb|in.gltf> <out.glb> [--map body_paint=<tên cũ>] [--map wheel_rim=<…>] [--map interior_main=<…>]
    [--map light_front=<…>] [--map light_rear=<…>] [--list]
  --list   chỉ in danh sách material và kích thước texture rồi thoát
  --map    đổi tên material <tên cũ> thành tên chuẩn (lặp được nhiều lần)`;

function die(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const positional = [];
  const maps = [];
  let list = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--list") {
      list = true;
    } else if (arg === "--map" || arg.startsWith("--map=")) {
      const value = arg === "--map" ? argv[++i] : arg.slice("--map=".length);
      const eq = value?.indexOf("=") ?? -1;
      if (!value || eq < 1 || eq === value.length - 1) {
        die(
          `--map cần dạng <tên chuẩn>=<tên cũ>, nhận được: ${value ?? ""}\n${USAGE}`,
        );
      }
      maps.push({ target: value.slice(0, eq), source: value.slice(eq + 1) });
    } else if (arg.startsWith("--")) {
      die(`Tuỳ chọn không hợp lệ: ${arg}\n${USAGE}`);
    } else {
      positional.push(arg);
    }
  }
  const [input, output, ...extra] = positional;
  if (!input || (!list && !output) || extra.length > 0) {
    die(`Thiếu hoặc thừa tham số.\n${USAGE}`);
  }
  return { input, output, maps, list };
}

function textureSize(texture) {
  try {
    const size = texture.getSize();
    return size ? `${size[0]}x${size[1]}` : "không rõ";
  } catch {
    return "không rõ";
  }
}

function printList(doc) {
  const root = doc.getRoot();
  console.log("Material:");
  for (const m of root.listMaterials())
    console.log(`  - ${m.getName() || "(không tên)"}`);
  console.log("Texture:");
  for (const t of root.listTextures()) {
    console.log(
      `  - ${t.getName() || t.getURI() || "(không tên)"}: ${textureSize(t)}`,
    );
  }
}

function removeCamerasAndLights(doc) {
  const root = doc.getRoot();
  for (const camera of root.listCameras()) camera.dispose();
  const lights = root
    .listExtensionsUsed()
    .find((ext) => ext.extensionName === "KHR_lights_punctual");
  if (lights) {
    for (const light of lights.listProperties()) light.dispose();
    lights.dispose();
  }
}

function printReport(report) {
  const { stats } = report;
  console.log("Báo cáo:");
  console.log(`  dung lượng: ${stats.bytes} byte`);
  console.log(`  mesh: ${stats.meshes}`);
  console.log(`  material: ${stats.materials.join(", ") || "(không có)"}`);
  console.log(
    `  texture lớn nhất: ${stats.maxTextureSize}px (giới hạn ${MAX_TEXTURE_SIZE})`,
  );
  console.log(`  compression: ${stats.compression ?? "none"}`);
  for (const e of report.errors)
    console.log(`  LỖI: ${e.code}${e.detail ? ` (${e.detail})` : ""}`);
  for (const w of report.warnings)
    console.log(`  CẢNH BÁO: ${w.code}${w.detail ? ` (${w.detail})` : ""}`);
  console.log(report.ok ? "Kết quả: ĐẠT" : "Kết quả: KHÔNG ĐẠT");
}

const { input, output, maps, list } = parseArgs(process.argv.slice(2));

if (!fs.existsSync(input) || !fs.statSync(input).isFile()) {
  die(`Không đọc được tệp đầu vào: ${input}`);
}

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });

let doc;
try {
  doc = await io.read(input);
} catch (error) {
  die(
    `Không đọc được ${input} như glTF/GLB: ${error instanceof Error ? error.message : error}`,
  );
}

if (list) {
  printList(doc);
  process.exit(0);
}

// Validate every --map before touching anything or writing output.
const materials = doc.getRoot().listMaterials();
const renames = [];
for (const { target, source } of maps) {
  const material = materials.find((m) => m.getName() === source);
  if (!material) die(`material ${source} không có`);
  const clash = materials.find((m) => m !== material && m.getName() === target);
  if (clash)
    die(
      `đã có material tên ${target}; không thể đổi ${source} thành ${target}`,
    );
  renames.push({ material, target });
}

removeCamerasAndLights(doc);
for (const { material, target } of renames) material.setName(target);

await doc.transform(
  // Not MATERIAL: materials with equal values but different names (body_paint vs interior_main)
  // must stay separate, or the showroom loses a recolourable slot.
  dedup({
    propertyTypes: [
      PropertyType.ACCESSOR,
      PropertyType.MESH,
      PropertyType.TEXTURE,
    ],
  }),
  // Keeps empty nodes with custom properties, such as the seats of the 3D room.
  prune({ keepExtras: true }),
  textureCompress({
    encoder: sharp,
    targetFormat: "webp",
    resize: [MAX_TEXTURE_SIZE, MAX_TEXTURE_SIZE],
  }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);

const bytes = await io.writeBinary(doc);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, bytes);
console.log(`Đã ghi ${output}`);

const report = inspectGlb(bytes);
printReport(report);
process.exit(report.ok ? 0 : 1);
