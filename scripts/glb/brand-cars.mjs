// Prepares the seven real cars of supabase/demo/real-cars.sql, the way concept-cars.mjs does for
// the invented ones. Licence plates, dealer stickers, crests and photos stuck on as pictures, and
// tyre makers' sidewall textures are not the modeller's own work, so they are taken off.
// Usage: node scripts/glb/brand-cars.mjs <folder with the downloaded .glb files> [slug]
// Writes <folder>/prepared/<slug>.glb and <folder>/optimized/<slug>.glb (upload the latter).
import {
  addSeat,
  clearTextures,
  die,
  material,
  prepareCars,
  removeNode,
  splitByNode,
  splitByPiece,
} from "./car-tools.mjs";

// `length` in metres is the real car's; `triangles` is what is left after thinning,
// `texture` the largest texture side (1024 unless given).
const CARS = [
  {
    slug: "lamborghini-gallardo-lp560-4-2010",
    file: "lamborghini_gallardo_2010.glb",
    length: 4.345,
    triangles: 150_000,
    prepare: prepareGallardo,
    maps: {
      body_paint: "paint",
      wheel_rim: "material",
      interior_main: "interior",
      light_front: "emission_1",
      light_rear: "light_glow_back",
    },
  },
  {
    slug: "lamborghini-urus-2019",
    file: "lamborghini_urus.glb",
    length: 5.112,
    triangles: 220_000,
    prepare: prepareUrus,
    maps: {
      body_paint: "LAK_.001",
      wheel_rim: "rims",
      light_front: "front lamps",
      light_rear: "rear lamps",
    },
  },
  {
    slug: "porsche-911-turbo-1975",
    file: "free_1975_porsche_911_930_turbo.glb",
    length: 4.291,
    triangles: 200_000,
    prepare: preparePorsche,
    shape: shapePorsche,
    maps: {
      body_paint: "paint",
      wheel_rim: "930_rim",
      light_front: "front lamps",
      light_rear: "930_lights",
    },
  },
  {
    slug: "mercedes-amg-gt-2015",
    file: "mercedes-benz_amg-gt_2015.glb",
    length: 4.546,
    triangles: 250_000,
    prepare: (doc) => plainTyre(doc, "tire-low"),
    maps: {
      body_paint: "car-paint-v2",
      wheel_rim: "Alu_ext.003",
      interior_main: "Leather_BK_glossy.001",
      light_front: "Light_Bulb_-_Off",
      light_rear: "Glass_-_Red_-_Ridged",
    },
  },
  {
    slug: "audi-r8-2008",
    file: "audi_r8_3d_model.glb",
    length: 4.431,
    triangles: 220_000,
    prepare: prepareAudi,
    maps: {
      body_paint: "material",
      wheel_rim: "tyre_rin",
      light_front: "Material.005",
      light_rear: "BACK_LIGHTS_BACK",
    },
  },
  {
    slug: "nissan-gt-r-2008",
    file: "nissan_gt-r_2008.glb",
    length: 4.655,
    triangles: 260_000,
    texture: 512,
    prepare: prepareNissan,
    shape: shapeNissan,
    maps: {
      body_paint: "lambert1",
      wheel_rim: "wheel",
      interior_main: "leather",
      light_front: "chrome_light",
      light_rear: "RedLights",
    },
  },
  {
    slug: "tesla-model-3-2021",
    file: "tesla_m3_model.glb",
    length: 4.694,
    triangles: 220_000,
    prepare: (doc) => removeMaterials(doc, /^(LicensePlate.*|White)$/),
    shape: shapeTesla,
    maps: {
      body_paint: "carpaint",
      wheel_rim: "Tire_Rims",
      interior_main: "GlossyInterior",
      light_front: "front lamps",
      light_rear: "RedLight",
    },
  },
];

/** Takes off everything made of the materials whose names match. */
function removeMaterials(doc, pattern) {
  let count = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      if (!pattern.test(prim.getMaterial()?.getName() ?? "")) continue;
      prim.dispose();
      count++;
    }
  }
  if (count === 0) die(`không có material nào khớp ${pattern}`);
}

/** Drops a tyre's textures, which carry the tyre maker's name. */
function plainTyre(doc, name) {
  const tyre = material(doc, name);
  clearTextures(tyre);
  tyre.setBaseColorFactor([0.015, 0.015, 0.015, 1]).setRoughnessFactor(0.9);
}

function prepareAudi(doc) {
  const names = doc
    .getRoot()
    .listNodes()
    .map((n) => n.getName())
    .filter((n) => /^license_plate.*_[01]$/.test(n));
  for (const name of names) removeNode(doc, name);
}

function prepareNissan(doc) {
  // The engine never shows: no part of the car opens.
  removeMaterials(doc, /^aluminium_engine_/);
  material(doc, "lambert1").setMetallicFactor(0.6).setRoughnessFactor(0.45);
}

function shapeNissan(doc) {
  addSeat(doc, "seat_driver", [0.37, 1.02, -0.3]);
  addSeat(doc, "seat_passenger", [-0.37, 1.02, -0.3]);
}

function prepareGallardo(doc) {
  removeMaterials(doc, /^bull_logo$/);
  clearTextures(material(doc, "engine"));
  material(doc, "engine")
    .setBaseColorFactor([0.02, 0.02, 0.02, 1])
    .setRoughnessFactor(0.5);
  plainTyre(doc, "tire");
}

// The whole car came in one black material: give each kind of part its own.
function prepareUrus(doc) {
  const paint = "LAK_.001";
  const part = (name, isPart, set) => {
    splitByNode(doc, paint, name, isPart);
    set(material(doc, name));
  };
  const look = (color, metallic, roughness) => (m) =>
    m
      .setBaseColorFactor([...color, 1])
      .setMetallicFactor(metallic)
      .setRoughnessFactor(roughness);
  const plane = (ids) => (n) => new RegExp(`^Plane\\.0(${ids})_`).test(n);
  const cylinder = (n) => n.startsWith("Cylinder.0");

  part("windows", plane("73|78|92"), look([0.01, 0.01, 0.012], 0, 0.05));
  part("mirrors", plane("74|75"), look([0.8, 0.8, 0.8], 1, 0.02));
  part("tyres", plane("65|67|70|72"), look([0.015, 0.015, 0.015], 0, 0.9));
  part(
    "discs",
    (n) =>
      plane("66|68|69|71")(n) || /^Cylinder\.0(09|12|3[014]|4[456])_/.test(n),
    look([0.3, 0.3, 0.3], 1, 0.35),
  );
  part(
    "exhausts",
    (n) => /^Cylinder\.0(39|4[023])_/.test(n),
    look([0.3, 0.3, 0.3], 1, 0.2),
  );
  part("rims", cylinder, look([0.5, 0.5, 0.52], 1, 0.25));
  part(
    "calipers",
    (n) => /^Cube\.0(63|64|65|70)_/.test(n),
    look([0.55, 0.35, 0.01], 0.1, 0.35),
  );
  part("front lamps", plane("04"), look([0.8, 0.82, 0.85], 0.2, 0.1));
  part("rear lamps", plane("97"), look([0.25, 0.005, 0.005], 0.1, 0.15));
  part("badges", plane("64|98"), look([0.6, 0.45, 0.15], 1, 0.3));
  // What is left besides the body, the mirror housings and the door handles.
  part(
    "trim",
    (n) => !/^(Plane\.077|Cube\.0(66|67|68|69|74|85))_/.test(n),
    look([0.012, 0.012, 0.012], 0, 0.45),
  );
  look([0.6, 0.38, 0.01], 0.3, 0.3)(material(doc, paint));
}

function preparePorsche(doc) {
  // `coat` is a second, see-through body over the paint; material_0 the shadow on the ground.
  removeMaterials(doc, /^(coat|plate|930_stickers|930_wunderbaum|material_0)$/);
  material(doc, "paint").setRoughnessFactor(0.35).setMetallicFactor(0.9);
  plainTyre(doc, "930_tire");
}

function shapePorsche(doc) {
  splitByPiece(doc, "930_lights", "front lamps", ({ min }) => min[2] > 0.5);
}

function shapeTesla(doc) {
  splitByPiece(doc, "innerLights", "front lamps", ({ min }) => min[2] > 0);
  // The empty frames of the two licence plates, and their screws.
  splitByPiece(doc, "BlackWash", "plate frames", ({ min, max }) => {
    const width = max[0] - min[0];
    const middle = Math.abs(min[0] + max[0]) / 2;
    const atEnd = Math.abs(min[2]) > 1.9;
    return (
      atEnd &&
      ((width < 0.4 && middle < 0.03) || (width < 0.05 && middle < 0.2))
    );
  });
  removeMaterials(doc, /^plate frames$/);
  addSeat(doc, "seat_driver", [0.37, 1.13, 0.1]);
  addSeat(doc, "seat_passenger", [-0.37, 1.13, 0.1]);
}

await prepareCars(CARS);
