// Prepares the five seed concept cars (supabase/seeds/02_catalog.sql) for the showroom, then runs
// each through the standard pipeline (optimize.mjs). Per-car steps the pipeline does not do:
// strip third-party logos (Khronos, tyre-maker sidewall text), drop the paint variants of the
// Khronos model, move the origin to the middle of the underbody, and name the parts the 3D room
// drives: lights, doors and seats (docs/runbooks/glb-pipeline.md, "Tên trong GLB").
// Usage: node scripts/glb/concept-cars.mjs <folder with the downloaded .glb files>
// Writes <folder>/prepared/<slug>.glb and <folder>/optimized/<slug>.glb (upload the latter).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, transformMesh } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";

const CARS = [
  {
    slug: "solvane-aria-gt-2025",
    file: "CarConcept.glb",
    prepare: prepareKhronosCarConcept,
    shape: shapeSolvane,
    maps: {
      body_paint: "Paint 1 Carmine",
      wheel_rim: "Rim1",
      interior_main: "Interior 3 Carmine",
      light_front: "Headlight",
      light_rear: "Brakelight",
    },
  },
  {
    slug: "talvik-lumen-e-2026",
    file: "free_concept_car_011__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    shape: shapeTalvik,
    maps: {
      body_paint: "body",
      wheel_rim: "wheel cover",
      interior_main: "plastic_smooth",
      light_front: "front lamps",
      light_rear: "taillight_chrome",
    },
  },
  {
    slug: "kestralis-k9-2024",
    file: "free_concept_car_025__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    maps: {
      body_paint: "body_color_supra.002",
      wheel_rim: "rims",
      light_front: "light",
      light_rear: "taillights",
    },
  },
  {
    slug: "orvenne-vesper-2025",
    file: "free_concept_car_039_-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    shape: shapeOrvenne,
    maps: {
      body_paint: "body_color_supra.001",
      wheel_rim: "rims.001",
      light_front: "front lamps",
      light_rear: "Material.001",
    },
  },
  {
    slug: "merovic-nox-2024",
    file: "free_concept_car_040__-_public_domain_cc0.glb",
    prepare: stripTyreSidewall,
    shape: shapeMerovic,
    maps: {
      body_paint: "body_color_supra.001",
      wheel_rim: "rims.001",
      light_front: "front lamps",
      light_rear: "chrome_StopLight",
    },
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

function findNode(doc, name) {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === name);
  if (!node) die(`node ${name} không có`);
  return node;
}

function removeNode(doc, name) {
  const node = findNode(doc, name);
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

// Everything below runs after centreOnGround, so positions are metres in the finished model:
// +X is the car's left, +Y up, +Z its nose.

/** Column-major 4x4 product a * b. */
function multiply(a, b) {
  return Array.from({ length: 16 }, (_, i) => {
    const [col, row] = [i >> 2, i & 3];
    return [0, 1, 2, 3].reduce(
      (sum, k) => sum + a[k * 4 + row] * b[col * 4 + k],
      0,
    );
  });
}

const translation = ([x, y, z]) => [
  ...[1, 0, 0, 0],
  ...[0, 1, 0, 0],
  ...[0, 0, 1, 0],
  ...[x, y, z, 1],
];

/** Adds an empty node to the car at a position in the finished model. */
function addPoint(doc, name, position, extras) {
  const car = findNode(doc, "car");
  const origin = car.getWorldTranslation();
  const node = doc
    .createNode(name)
    .setTranslation(position.map((v, i) => v - origin[i]))
    .setExtras(extras);
  car.addChild(node);
  return node;
}

/** A door: turns about `hinge`, by `open` degrees (x, y, z) when fully open. */
const addDoor = (doc, name, hinge, open) =>
  addPoint(doc, name, hinge, { open });

/** Where a seated person's eyes are; they look along +Z. */
const addSeat = (doc, name, eyes) => addPoint(doc, name, eyes, { seat: true });

/** Gives the listed nodes' meshes their own copy of the material they share with others. */
function splitByNode(doc, name, copyName, isPart) {
  const source = material(doc, name);
  const copy = source.clone().setName(copyName);
  let count = 0;
  for (const node of doc.getRoot().listNodes()) {
    if (!isPart(node.getName())) continue;
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      if (prim.getMaterial() !== source) continue;
      prim.setMaterial(copy);
      count++;
    }
  }
  if (count === 0) die(`không tách được ${copyName} từ ${name}`);
}

/**
 * Moves the loose pieces of a material's meshes that `isPart` accepts (by their bounds in the
 * finished model) to a copy of that material, e.g. lamp bowls modelled as one with chrome trim.
 */
function splitByPiece(doc, name, copyName, isPart) {
  const source = material(doc, name);
  const copy = source.clone().setName(copyName);
  let count = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    for (const prim of mesh?.listPrimitives() ?? []) {
      if (prim.getMaterial() !== source) continue;
      const m = node.getWorldMatrix();
      const position = prim.getAttribute("POSITION");
      const indices = prim.getIndices().getArray();
      // Vertices at one spot belong together even where the mesh has a seam.
      const spots = new Map();
      const points = [];
      const spotOf = [];
      for (let i = 0; i < position.getCount(); i++) {
        const [x, y, z] = position.getElement(i, []);
        const p = [0, 1, 2].map(
          (k) => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k],
        );
        const key = p.map((v) => v.toFixed(4)).join();
        if (!spots.has(key)) spots.set(key, spots.size);
        points.push(p);
        spotOf.push(spots.get(key));
      }
      const parent = Array.from(spots.values());
      const find = (a) => {
        while (parent[a] !== a) a = parent[a] = parent[parent[a]];
        return a;
      };
      for (let i = 0; i < indices.length; i += 3) {
        const a = find(spotOf[indices[i]]);
        parent[find(spotOf[indices[i + 1]])] = a;
        parent[find(spotOf[indices[i + 2]])] = a;
      }
      const bounds = new Map();
      points.forEach((p, i) => {
        const piece = find(spotOf[i]);
        const b = bounds.get(piece) ?? { min: [...p], max: [...p] };
        bounds.set(piece, b);
        for (let k = 0; k < 3; k++) {
          b.min[k] = Math.min(b.min[k], p[k]);
          b.max[k] = Math.max(b.max[k], p[k]);
        }
      });
      const part = [];
      const rest = [];
      for (let i = 0; i < indices.length; i += 3) {
        const taken = isPart(bounds.get(find(spotOf[indices[i]])));
        (taken ? part : rest).push(...indices.slice(i, i + 3));
      }
      if (part.length === 0) continue;
      count++;
      const withIndices = (target, list) =>
        target.setIndices(
          doc
            .createAccessor()
            .setType("SCALAR")
            .setArray(new Uint32Array(list))
            .setBuffer(position.getBuffer()),
        );
      mesh.addPrimitive(withIndices(prim.clone().setMaterial(copy), part));
      if (rest.length > 0) withIndices(prim, rest);
      else mesh.removePrimitive(prim);
    }
  }
  if (count === 0) die(`không tách được ${copyName} từ ${name}`);
}

// Butterfly doors: up, and leaning out.
function shapeSolvane(doc) {
  for (const [side, name, x] of [
    ["left", "BodyDoorLColor1", 1],
    ["right", "BodyDoorRColor1", -1],
  ]) {
    const door = findNode(doc, name);
    const hinge = door.getWorldTranslation();
    // Closed, the door must stay as it was under its old, rotated parents.
    const closed = multiply(
      translation(hinge.map((v) => -v)),
      door.getWorldMatrix(),
    );
    addDoor(doc, `door_${side}`, hinge, [60, -25 * x, -15 * x]).addChild(door);
    door.setMatrix(closed);
  }
  addSeat(doc, "seat_driver", [0, 0.93, 0.12]);
  addSeat(doc, "seat_passenger", [0.45, 0.92, -0.38]);
}

// The doors hang on a skeleton, each on one bone: bake them into plain meshes on a hinge.
function shapeTalvik(doc) {
  const root = doc.getRoot();
  const [skin] = root.listSkins();
  const joints = skin.listJoints();
  const inverse = skin.getInverseBindMatrices();
  const doors = new Map();
  for (const [side, bone, x] of [
    ["left", "Bone.001_01", 1],
    ["right", "Bone.002_02", -1],
  ]) {
    const joint = findNode(doc, bone);
    const hinge = joint.getWorldTranslation();
    const bind = inverse.getElement(joints.indexOf(joint), []);
    doors.set(joints.indexOf(joint), {
      pivot: addDoor(doc, `door_${side}`, hinge, [0, -60 * x, 0]),
      matrix: multiply(
        translation(hinge.map((v) => -v)),
        multiply(joint.getWorldMatrix(), bind),
      ),
    });
  }
  for (const node of root.listNodes()) {
    if (!node.getSkin()) continue;
    const mesh = node.getMesh();
    // Every vertex of a door mesh follows the same single bone.
    const [first] = mesh.listPrimitives();
    const weights = first.getAttribute("WEIGHTS_0").getElement(0, []);
    const bone = first.getAttribute("JOINTS_0").getElement(0, [])[
      weights.indexOf(Math.max(...weights))
    ];
    const door = doors.get(bone);
    if (!door) die(`${node.getName()} không gắn với cửa nào`);
    transformMesh(mesh, door.matrix);
    for (const prim of mesh.listPrimitives()) {
      prim.setAttribute("JOINTS_0", null).setAttribute("WEIGHTS_0", null);
    }
    door.pivot.addChild(doc.createNode(node.getName()).setMesh(mesh));
    node.dispose();
  }
  for (const animation of root.listAnimations()) animation.dispose();
  skin.dispose();
  findNode(doc, "Armature").dispose();

  splitByNode(doc, "metal_dark_2", "wheel cover", (n) =>
    n.startsWith("wheel_cover"),
  );
  splitByNode(doc, "chrome", "front lamps", (n) =>
    /^Cube\.(021|039|053)_chrome/.test(n),
  );
  addSeat(doc, "seat_driver", [0.32, 1.02, -0.22]);
  addSeat(doc, "seat_passenger", [-0.32, 1.02, -0.22]);
}

function shapeOrvenne(doc) {
  // Both lamps of each headlight and the fog lamps, not the windscreen trim or the wheel nuts.
  splitByPiece(
    doc,
    "chrome",
    "front lamps",
    ({ min, max }) => min[2] > 1.35 && max[0] - min[0] < 0.2,
  );
}

function shapeMerovic(doc) {
  // The light bar and the lower lamps, not the bumper trim.
  splitByPiece(
    doc,
    "chrome",
    "front lamps",
    ({ min }) => min[2] > 1.4 && min[1] > 0.5,
  );
  // The modeller's channel name, front and rear.
  removeNode(doc, "Object_19");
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
  car.shape?.(doc);
  await doc.transform(prune({ keepExtras: true }));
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
