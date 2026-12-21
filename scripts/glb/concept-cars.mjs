// Prepares the five seed concept cars (supabase/seeds/02_catalog.sql) for the showroom, then runs
// each through the standard pipeline (optimize.mjs). Per-car steps the pipeline does not do:
// strip third-party logos (Khronos, tyre-maker sidewall text), drop the paint variants of the
// Khronos model, and move the origin to the middle of the underbody.
// Usage: node scripts/glb/concept-cars.mjs <folder with the downloaded .glb files>
// Writes <folder>/prepared/<slug>.glb and <folder>/optimized/<slug>.glb (upload the latter).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";

const CARS = [
  {
    slug: "solvane-aria-gt-2025",
    file: "CarConcept.glb",
    prepare: prepareKhronosCarConcept,
    maps: {
      body_paint: "Paint 1 Carmine",
      wheel_rim: "Rim2",
      interior_main: "Interior 3 Carmine",
    },
  },
  {
    slug: "talvik-lumen-e-2026",
    file: "free_concept_car_011__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    maps: {
      body_paint: "body",
      wheel_rim: "rims.001",
      interior_main: "plastic_smooth",
    },
  },
  {
    slug: "kestralis-k9-2024",
    file: "free_concept_car_025__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    maps: { body_paint: "body_color_supra.002", wheel_rim: "rims" },
  },
  {
    slug: "orvenne-vesper-2025",
    file: "free_concept_car_039_-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    maps: { body_paint: "body_color_supra.001", wheel_rim: "rims.001" },
  },
  {
    slug: "merovic-nox-2024",
    file: "free_concept_car_040__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    maps: { body_paint: "body_color_supra.001", wheel_rim: "rims.001" },
  },
];

function die(message) {
  console.error(message);
  process.exit(1);
}

function material(doc, name) {
  const found = doc
    .getRoot()
    .listMaterials()
    .find((m) => m.getName() === name);
  if (!found) die(`material ${name} không có`);
  return found;
}

function removeNode(doc, name) {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === name);
  if (!node) die(`node ${name} không có`);
  node.getMesh()?.dispose();
  node.dispose();
}

function clearTextures(mat) {
  mat.setBaseColorTexture(null);
  mat.setNormalTexture(null);
  mat.setOcclusionTexture(null);
  mat.setMetallicRoughnessTexture(null);
  mat.setEmissiveTexture(null);
  const specular = mat.getExtension("KHR_materials_specular");
  specular?.setSpecularTexture(null);
  specular?.setSpecularColorTexture(null);
}

// The Unity Fan tyres carry a real tyre maker's name and model on the sidewall normal map.
function stripTyreSidewall(doc) {
  clearTextures(material(doc, "rubber___tires.001"));
}

// Khronos glTF sample "Car Concept" (CC-BY 4.0): the licence plate, the steering-wheel emblem,
// the tyre sidewalls and an emissive atlas all show the Khronos / 3D Commerce logos.
function prepareKhronosCarConcept(doc) {
  const root = doc.getRoot();
  const logo = material(doc, "License").getBaseColorTexture();
  if (!logo) die("không thấy texture logo của material License");
  removeNode(doc, "License Plate");
  removeNode(doc, "InteriorSteeringEmblem");
  for (const mat of root.listMaterials()) {
    if (mat.getEmissiveTexture() === logo) {
      mat.setEmissiveTexture(null);
      mat.setEmissiveFactor([0, 0, 0]);
    }
  }
  const tyre = material(doc, "Tireside");
  clearTextures(tyre);
  tyre.setBaseColorFactor([0.02, 0.02, 0.02, 1]);
  // The showroom recolours body_paint itself; the alternative paints would only add weight.
  root
    .listExtensionsUsed()
    .find((ext) => ext.extensionName === "KHR_materials_variants")
    ?.dispose();
  doc.getRoot().getAsset().copyright =
    "Car Concept by Eric Chadwick, Darmstadt Graphics Group GmbH, 2024, CC BY 4.0 " +
    "(https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept). " +
    "Modified for ShowroomCar3D: logos and paint variants removed, materials renamed, compressed.";
}

// Origin to the centre of the footprint, wheels on y = 0. Skinned meshes (the doors of 011)
// are skipped: their node bounds ignore the skeleton and sit far from the car.
function centreOnGround(doc) {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  scene.traverse((node) => {
    if (!node.getMesh() || node.getSkin()) return;
    const b = getBounds(node);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], b.min[i]);
      max[i] = Math.max(max[i], b.max[i]);
    }
  });
  const offset = [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2];
  const car = doc.createNode("car").setTranslation(offset);
  for (const child of scene.listChildren()) car.addChild(child);
  scene.addChild(car);
  return max.map((v, i) => v - min[i]);
}

const folder = process.argv[2];
if (!folder || !fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
  die(
    "Cách dùng: node scripts/glb/concept-cars.mjs <thư mục chứa .glb tải về>",
  );
}

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const prepared = path.join(folder, "prepared");
const optimized = path.join(folder, "optimized");
fs.mkdirSync(prepared, { recursive: true });
fs.mkdirSync(optimized, { recursive: true });

let failed = false;
for (const car of CARS) {
  console.log(`\n=== ${car.slug} (${car.file})`);
  const doc = await io.read(path.join(folder, car.file));
  car.prepare(doc);
  await doc.transform(prune());
  const size = centreOnGround(doc);
  console.log(
    `kích thước (m): rộng ${size[0].toFixed(2)}, cao ${size[1].toFixed(2)}, dài ${size[2].toFixed(2)}`,
  );
  const prep = path.join(prepared, `${car.slug}.glb`);
  await io.write(prep, doc);

  const args = [
    "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
    path.join(import.meta.dirname, "optimize.mjs"),
    prep,
    path.join(optimized, `${car.slug}.glb`),
  ];
  for (const [target, source] of Object.entries(car.maps)) {
    args.push("--map", `${target}=${source}`);
  }
  const run = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
