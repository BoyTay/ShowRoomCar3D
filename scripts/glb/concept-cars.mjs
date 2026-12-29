// Prepares the five seed concept cars (supabase/seeds/02_catalog.sql) for the showroom, then runs
// each through the standard pipeline (optimize.mjs). Per-car steps the pipeline does not do:
// strip third-party logos (Khronos, tyre-maker sidewall text), drop the paint variants of the
// Khronos model, move the origin to the middle of the underbody, and name the parts the 3D room
// drives: lights, doors and seats (docs/runbooks/glb-pipeline.md, "Tên trong GLB").
// Usage: node scripts/glb/concept-cars.mjs <folder with the downloaded .glb files>
// Writes <folder>/prepared/<slug>.glb and <folder>/optimized/<slug>.glb (upload the latter).
import { transformMesh } from "@gltf-transform/functions";
import {
  addDoor,
  addSeat,
  clearTextures,
  die,
  findNode,
  material,
  multiply,
  prepareCars,
  removeNode,
  splitByNode,
  splitByPiece,
  translation,
} from "./car-tools.mjs";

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

await prepareCars(CARS);
