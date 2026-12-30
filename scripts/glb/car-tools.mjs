// Shared by the scripts that prepare the showroom's cars (concept-cars.mjs, brand-cars.mjs).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  prune,
  simplifyPrimitive,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

export function die(message) {
  console.error(message);
  process.exit(1);
}

export function material(doc, name) {
  const found = doc
    .getRoot()
    .listMaterials()
    .find((m) => m.getName() === name);
  if (!found) die(`material ${name} không có`);
  return found;
}

export function findNode(doc, name) {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === name);
  if (!node) die(`node ${name} không có`);
  return node;
}

export function removeNode(doc, name) {
  const node = findNode(doc, name);
  node.getMesh()?.dispose();
  node.dispose();
}

export function clearTextures(mat) {
  mat.setBaseColorTexture(null);
  mat.setNormalTexture(null);
  mat.setOcclusionTexture(null);
  mat.setMetallicRoughnessTexture(null);
  mat.setEmissiveTexture(null);
  const specular = mat.getExtension("KHR_materials_specular");
  specular?.setSpecularTexture(null);
  specular?.setSpecularColorTexture(null);
}

// Origin to the centre of the footprint, wheels on y = 0, and the car `length` metres long when
// one is given (some modellers do not work in metres). Skinned meshes (the doors of 011)
// are skipped: their node bounds ignore the skeleton and sit far from the car.
export function centreOnGround(doc, length) {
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
  const scale = length ? length / (max[2] - min[2]) : 1;
  const offset = [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2];
  const car = doc
    .createNode("car")
    .setTranslation(offset.map((v) => v * scale))
    .setScale([scale, scale, scale]);
  for (const child of scene.listChildren()) car.addChild(child);
  scene.addChild(car);
  return max.map((v, i) => (v - min[i]) * scale);
}

// Everything below runs after centreOnGround, so positions are metres in the finished model:
// +X is the car's left, +Y up, +Z its nose.

/** Column-major 4x4 product a * b. */
export function multiply(a, b) {
  return Array.from({ length: 16 }, (_, i) => {
    const [col, row] = [i >> 2, i & 3];
    return [0, 1, 2, 3].reduce(
      (sum, k) => sum + a[k * 4 + row] * b[col * 4 + k],
      0,
    );
  });
}

export const translation = ([x, y, z]) => [
  ...[1, 0, 0, 0],
  ...[0, 1, 0, 0],
  ...[0, 0, 1, 0],
  ...[x, y, z, 1],
];

/** Adds an empty node to the car at a position in the finished model. */
export function addPoint(doc, name, position, extras) {
  const car = findNode(doc, "car");
  const origin = car.getWorldTranslation();
  const [scale] = car.getWorldScale();
  const node = doc
    .createNode(name)
    .setTranslation(position.map((v, i) => (v - origin[i]) / scale))
    .setExtras(extras);
  car.addChild(node);
  return node;
}

/** A door: turns about `hinge`, by `open` degrees (x, y, z) when fully open. */
export const addDoor = (doc, name, hinge, open) =>
  addPoint(doc, name, hinge, { open });

/** Where a seated person's eyes are; they look along +Z. */
export const addSeat = (doc, name, eyes) =>
  addPoint(doc, name, eyes, { seat: true });

/** Gives the listed nodes' meshes their own copy of the material they share with others. */
export function splitByNode(doc, name, copyName, isPart) {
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
export function splitByPiece(doc, name, copyName, isPart) {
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

function countTriangles(doc) {
  let count = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const list = prim.getIndices() ?? prim.getAttribute("POSITION");
      count += list.getCount() / 3;
    }
  }
  return count;
}

/**
 * Thins the meshes to about `triangles` triangles and the textures to `texture` px. The body keeps every
 * triangle: its reflections show the smallest dent.
 */
async function reduce(doc, { triangles, texture = 1024, maps }) {
  const before = countTriangles(doc);
  await MeshoptSimplifier.ready;
  await doc.transform(weld());
  const body = material(doc, maps.body_paint);
  const others = doc
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .filter((prim) => prim.getMaterial() !== body);
  const size = (prim) => prim.getIndices().getCount() / 3;
  const rest = others.reduce((sum, prim) => sum + size(prim), 0);
  const ratio = (triangles - (before - rest)) / rest;
  if (ratio < 1) {
    for (const prim of others) {
      simplifyPrimitive(prim, {
        simplifier: MeshoptSimplifier,
        ratio: Math.max(ratio, 0.1),
        error: 0.001,
      });
    }
  }
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize: [texture, texture],
    }),
  );
  console.log(
    `tam giác: ${Math.round(before)} còn ${Math.round(countTriangles(doc))}`,
  );
}

/** Prepares the cars of the list (or the one named on the command line) and runs it through optimize.mjs. */
export async function prepareCars(cars) {
  const [folder, only] = process.argv.slice(2);
  if (
    !folder ||
    !fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()
  ) {
    die(
      `Cách dùng: node scripts/glb/${path.basename(process.argv[1])} <thư mục chứa .glb tải về> [slug]`,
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
  for (const car of cars.filter((c) => !only || c.slug === only)) {
    console.log(`\n=== ${car.slug} (${car.file})`);
    const doc = await io.read(path.join(folder, car.file));
    car.prepare(doc);
    await doc.transform(prune());
    const size = centreOnGround(doc, car.length);
    car.shape?.(doc);
    await doc.transform(prune({ keepExtras: true }));
    console.log(
      `kích thước (m): rộng ${size[0].toFixed(2)}, cao ${size[1].toFixed(2)}, dài ${size[2].toFixed(2)}`,
    );
    if (car.triangles) await reduce(doc, car);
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
}
