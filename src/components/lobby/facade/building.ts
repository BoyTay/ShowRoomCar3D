import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  TorusGeometry,
} from "three";
import { SPOTS, UPPER as UP, type SpotId } from "@/lib/lobby/spots";
import { LAMP_ROWS } from "@/lib/lobby/walk";
import { Boxes, copies, drawn, group, pane, random, type Copy } from "./kit";
import { DEPTH, HALF, type Materials } from "./materials";
import { addSigns } from "./sign";

/** Underside of the upper floor, the ceiling, half the opening between floors. */
const SLAB = 4.4;
const TOP = 9.1;
const VOID = 7.5;
const FLAT = Math.PI / 2;
/** The sliding doors: how far each leaf stands from the middle. */
const DOOR_SHUT = 0.77;
const DOOR_OPEN = 2.3;
const DOOR_Z = 0.35;
const SIDES = [-1, 1];

export type Building = {
  group: Group;
  /** The turntable in the middle: what stands on it turns with it. */
  turntable: Group;
  setDoor(open: number): void;
  /** Ceiling lamps from the door inwards. */
  setRows(rows: number[]): void;
  setWalls(light: number): void;
};

/**
 * The showroom: two floors behind a glass front, built from plain shapes.
 * Metres; the glass stands at z = 0 and the forecourt lies towards +z.
 * `taken`: the places with a car. `photos` hang lit on the back wall. `onRedraw`: a texture came in late.
 */
export function createBuilding(
  m: Materials,
  taken: SpotId[],
  photos: string[],
  onRedraw: () => void,
): Building {
  const { metal, dark, stone, glass, lamp, led } = m;
  const world = new Group();
  const boxes = new Boxes();
  const rnd = random(11);

  // Shell.
  boxes.add(
    [HALF * 2 + 2.4, 0.95, DEPTH + 3.4],
    [0, TOP + 0.45, -DEPTH / 2 + 0.5],
    metal,
  );
  for (const s of SIDES)
    boxes.add([0.35, TOP, DEPTH], [s * HALF, TOP / 2, -DEPTH / 2], dark);
  boxes.add([HALF * 2, TOP, 0.3], [0, TOP / 2, -DEPTH - 0.15], dark);

  // Walls: wooden slats at the back, plaster at the sides, lit from above.
  const wood = drawn(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#c39a68");
    g.addColorStop(0.3, "#7c5c3c");
    g.addColorStop(0.72, "#5a432d");
    g.addColorStop(1, "#93714a");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      c.fillStyle = `rgba(12,8,5,${0.5 + rnd() * 0.2})`;
      c.fillRect(x, 0, 5, h);
      c.fillStyle = `rgba(255,225,180,${rnd() * 0.09})`;
      c.fillRect(x + 5, 0, 11, h);
    }
  });
  wood.wrapS = RepeatWrapping;
  wood.repeat.x = 2.6;
  const plaster = drawn(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#8b8272");
    g.addColorStop(0.5, "#4b4741");
    g.addColorStop(1, "#393733");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(10,10,12,.45)";
    for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 2, h);
  });
  const backWall = new MeshBasicMaterial({ map: wood });
  const sideWall = new MeshBasicMaterial({ map: plaster });
  pane(world, [HALF * 2 - 0.4, TOP], [0, TOP / 2, -DEPTH + 0.02], backWall);
  for (const s of SIDES)
    for (const [y, h] of [
      [SLAB / 2, SLAB],
      [(UP + TOP) / 2, TOP - UP],
    ] as const)
      pane(world, [DEPTH, h], [s * (HALF - 0.2), y, -DEPTH / 2], sideWall, {
        ry: -s * FLAT,
      });

  // Roof edge: joints in the metal, a wooden soffit, downlights.
  for (let x = -HALF; x <= HALF; x += 2.4)
    boxes.add([0.025, 0.86, 0.02], [x, TOP + 0.45, 2.21], dark);
  const soffit = wood.clone();
  soffit.repeat.set(6, 0.16);
  soffit.offset.y = 0.45;
  pane(
    world,
    [HALF * 2 + 2.2, 2.2],
    [0, TOP - 0.035, 1.12],
    new MeshBasicMaterial({ map: soffit, color: 0x8f7a5e }),
    { rx: FLAT },
  );
  const downlights: Copy[] = [];
  for (let x = -16.5; x <= 16.6; x += 3) downlights.push([x, TOP - 0.05, 1.25]);
  world.add(
    copies(new CylinderGeometry(0.11, 0.11, 0.03, 16), lamp, downlights),
  );

  // The upper floor is a U around the open middle, with a glass railing.
  const wing = HALF - VOID;
  for (const s of SIDES) {
    boxes.add(
      [wing, UP - SLAB, DEPTH - 0.2],
      [s * (VOID + wing / 2), (UP + SLAB) / 2, -DEPTH / 2 - 0.1],
      stone,
    );
    boxes.add(
      [0.05, 0.05, DEPTH - 5.2],
      [s * (VOID - 0.03), SLAB + 0.04, -DEPTH / 2 + 2.4],
      led,
    );
    boxes.add(
      [0.06, 0.05, DEPTH - 5],
      [s * (VOID + 0.06), UP + 1.04, -DEPTH / 2 + 2.5],
      metal,
    );
    pane(
      world,
      [DEPTH - 5, 1.02],
      [s * (VOID + 0.06), UP + 0.51, -DEPTH / 2 + 2.5],
      glass,
      { ry: FLAT },
    );
  }
  boxes.add(
    [VOID * 2, UP - SLAB, 5],
    [0, (UP + SLAB) / 2, -DEPTH + 2.5],
    stone,
  );
  boxes.add([VOID * 2, 0.05, 0.05], [0, SLAB + 0.04, -DEPTH + 5.03], led);
  boxes.add([VOID * 2 - 3.4, 0.05, 0.06], [0, UP + 1.04, -DEPTH + 4.94], metal);
  pane(world, [VOID * 2 - 3.4, 1.02], [0, UP + 0.51, -DEPTH + 4.94], glass);

  // Stairs on both sides, a line of light under every step.
  for (const s of SIDES)
    for (let i = 0; i < 24; i++) {
      const y = (i + 1) * 0.196;
      const z = -13.3 - i * 0.248;
      boxes.add([1.5, 0.07, 0.3], [s * 6.65, y, z], stone);
      boxes.add([1.4, 0.02, 0.02], [s * 6.65, y - 0.045, z + 0.14], led);
    }

  // Ceiling, and lamps in rows that come on from the door inwards.
  pane(world, [HALF * 2, DEPTH], [0, TOP - 0.02, -DEPTH / 2], dark, {
    rx: FLAT,
  });
  const lampLight = lamp.color.clone();
  const rows = Array.from({ length: LAMP_ROWS }, (_, i) => {
    const row = lamp.clone();
    const z = -2.2 - i * 3.2;
    for (const x of [-13, -8.6, -2.9, 2.9, 8.6, 13]) {
      const middle = Math.abs(x) < 3;
      boxes.add(
        [middle ? 0.09 : 3.2, 0.05, middle ? 2.6 : 0.09],
        [x, TOP - 0.12, z],
        row,
      );
    }
    if (z > -19)
      for (const x of [-15.5, -12.2, -9, 9, 12.2, 15.5])
        boxes.add([0.34, 0.03, 0.34], [x, SLAB - 0.02, z], row);
    return row;
  });

  // Photos on the back wall, the desk, seats.
  const loader = new TextureLoader();
  SIDES.forEach((s, i) => {
    const url = photos[i];
    if (!url) return;
    const picture = new MeshBasicMaterial({ color: 0x333333 });
    loader.load(url, (map) => {
      map.colorSpace = SRGBColorSpace;
      picture.map = map;
      picture.color.setScalar(1.1);
      picture.needsUpdate = true;
      onRedraw();
    });
    pane(world, [6.2, 3.45], [s * 12.4, 2.25, -19.6], picture);
    boxes.add([6.4, 3.65, 0.12], [s * 12.4, 2.25, -19.7], metal);
  });
  boxes.add([4.6, 1.05, 1], [0, 0.525, -20.6], stone);
  boxes.add([4.6, 0.04, 0.04], [0, 0.12, -20.08], led);
  for (const s of SIDES) {
    boxes.add([1.1, 0.38, 3.6], [s * 16.7, 0.33, -9.4], dark);
    boxes.add([0.25, 0.5, 3.6], [s * 17.2, 0.72, -9.4], dark);
    boxes.add([0.9, 0.05, 0.9], [s * 15.2, 0.42, -9.4], metal);
  }

  // Places for cars: the turntable, two plinths at the glass, lit slabs.
  const ring = (
    parent: Group,
    radius: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new Mesh(new TorusGeometry(radius, 0.023, 6, 88), led);
    mesh.rotation.x = FLAT;
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  const turntable = group(world, SPOTS[0]!.x, 0, SPOTS[0]!.z);
  // The turntable and the two plinths stay; a place on the bare floor is only
  // marked when a car stands on it.
  SPOTS.forEach((p, i) => {
    if (i === 0) {
      const disc = new Mesh(new CylinderGeometry(3.1, 3.15, 0.16, 72), stone);
      disc.position.y = 0.08;
      turntable.add(disc);
      ring(turntable, 3.14, 0, 0.05, 0);
      return;
    }
    if (i < 3) {
      const plinth = new Mesh(new CylinderGeometry(2.75, 2.8, 0.3, 64), stone);
      plinth.position.set(p.x, 0.15, p.z);
      world.add(plinth);
      ring(world, 2.82, p.x, 0.06, p.z);
      ring(world, 2.76, p.x, 0.29, p.z);
      return;
    }
    if (!taken.includes(p.id)) return;
    const at = (x: number, y: number, z: number): [number, number, number] => [
      p.x + x * Math.cos(p.r) + z * Math.sin(p.r),
      p.y + y,
      p.z - x * Math.sin(p.r) + z * Math.cos(p.r),
    ];
    boxes.add([2.7, 0.03, 5.3], at(0, 0.015, 0), dark, p.r);
    for (const s of SIDES) {
      boxes.add([0.03, 0.02, 5.3], at(s * 1.36, 0.03, 0), led, p.r);
      boxes.add([2.75, 0.02, 0.03], at(0, 0.03, s * 2.66), led, p.r);
    }
  });

  addFront(world, boxes, m, rnd);
  addSigns(world, boxes, m, DEPTH, TOP, onRedraw);

  // The two door leaves.
  const leaves = SIDES.map((s) => {
    const leaf = group(world, s * DOOR_SHUT, 0, DOOR_Z + 0.06);
    pane(leaf, [1.5, 3.24], [0, 1.64, 0], glass);
    const frame = new Boxes();
    frame.add([1.52, 0.07, 0.07], [0, 3.26, 0], metal);
    frame.add([1.52, 0.09, 0.07], [0, 0.05, 0], metal);
    for (const x of [-0.74, 0.74])
      frame.add([0.06, 3.3, 0.07], [x, 1.65, 0], metal);
    frame.add([0.045, 1.5, 0.05], [-s * 0.6, 1.35, 0.09], m.brass);
    frame.into(leaf);
    return leaf;
  });
  boxes.into(world);

  return {
    group: world,
    turntable,
    setDoor(open) {
      leaves.forEach((leaf, i) => {
        leaf.position.x =
          SIDES[i]! * (DOOR_SHUT + (DOOR_OPEN - DOOR_SHUT) * open);
      });
    },
    setRows(levels) {
      rows.forEach((row, i) =>
        row.color.copy(lampLight).multiplyScalar(levels[i] ?? 1),
      );
    },
    setWalls(light) {
      backWall.color.setScalar(light);
      sideWall.color.setScalar(light);
    },
  };
}

/** The glass front with its frame, columns, fins, balcony and the entrance. */
function addFront(
  world: Group,
  boxes: Boxes,
  { metal, stone, fin, glass, lamp, front, led, path }: Materials,
  rnd: () => number,
) {
  const upper = TOP - UP;
  /** From the entrance to the corner, on one side. */
  const wide = HALF - 3.2;

  for (let x = -HALF; x <= HALF + 0.1; x += 3) {
    const short = Math.abs(x) < 3.1;
    const h = short ? upper : TOP;
    boxes.add([0.09, h, 0.2], [x, TOP - h / 2, 0.02], metal);
  }
  boxes.add([HALF * 2, 0.07, 0.14], [0, 7.6, 0.02], metal);
  boxes.add([HALF * 2, 0.46, 0.3], [0, SLAB + 0.2, 0.02], metal);
  pane(world, [HALF * 2, upper], [0, UP + upper / 2, 0.03], front);

  // LED along the edges of the roof, the corners and the floors.
  const roof = HALF + 1.2;
  for (const y of [TOP + 0.02, TOP + 0.9])
    boxes.add([roof * 2, 0.06, 0.06], [0, y, 2.22], led);

  for (const s of SIDES) {
    const middle = s * (3.2 + wide / 2);
    boxes.add([wide, 0.14, 0.14], [middle, 0.07, 0.02], metal);
    boxes.add([wide, 0.06, 0.14], [middle, 2.95, 0.02], metal);
    pane(world, [wide, SLAB], [middle, SLAB / 2, 0.03], front);

    boxes.add([0.06, 0.94, 0.06], [s * roof, TOP + 0.46, 2.22], led);
    boxes.add(
      [0.06, 0.06, DEPTH + 3],
      [s * roof, TOP + 0.02, -DEPTH / 2 + 0.5],
      led,
    );
    boxes.add([0.07, TOP, 0.07], [s * (HALF + 0.12), TOP / 2, 0.16], led);
    const lit = HALF - 3.6;
    boxes.add([lit, 0.05, 0.05], [s * (3.6 + lit / 2), SLAB + 0.2, 0.2], led);
    boxes.add([lit, 0.05, 0.05], [s * (3.6 + lit / 2), 0.05, 0.24], led);

    // Columns in front of the glass carry the roof.
    boxes.add([0.8, TOP, 0.8], [s * 17.5, TOP / 2, 1.45], metal);
    boxes.add([0.36, TOP, 0.36], [s * 5.4, TOP / 2, 1.75], metal);
    boxes.add([0.035, TOP - 0.2, 0.035], [s * 5.4, TOP / 2, 1.94], led);
    boxes.add([0.035, TOP - 0.2, 0.035], [s * 17.5, TOP / 2, 1.87], led);
    boxes.add([1.1, 0.16, 1.1], [s * 17.5, 0.08, 1.45], stone);
    boxes.add([0.6, 0.12, 0.6], [s * 5.4, 0.06, 1.75], stone);

    // Upright fins in front of the upper floor.
    for (let x = 6.4; x < 16.9; x += 0.95)
      boxes.add(
        [0.05, upper - 0.1, 0.5],
        [s * x, UP + upper / 2 + 0.05, 0.62],
        fin,
      );
    for (const y of [UP + 0.12, TOP - 0.12])
      boxes.add([10.9, 0.07, 0.5], [s * 11.6, y, 0.62], metal);
  }

  // A shallow balcony over the entrance.
  const deck = SLAB + 0.73;
  boxes.add([10.4, 0.22, 2.5], [0, SLAB + 0.62, 1.3], metal);
  boxes.add([10.4, 0.045, 0.045], [0, SLAB + 0.55, 2.57], led);
  pane(world, [10.2, 1.05], [0, deck + 0.54, 2.48], front);
  boxes.add([10.3, 0.06, 0.07], [0, deck + 1.09, 2.48], metal);
  for (const s of SIDES) {
    pane(world, [2.4, 1.05], [s * 5.12, deck + 0.54, 1.3], glass, { ry: FLAT });
    boxes.add([0.07, 0.06, 2.4], [s * 5.12, deck + 1.09, 1.3], metal);
  }

  // The entrance: a dark portal with a line of light, glass beside the doors.
  const out = 2.5;
  for (const s of SIDES) {
    boxes.add(
      [0.5, SLAB + 0.25, out + 0.2],
      [s * 3.35, (SLAB + 0.25) / 2, out / 2],
      metal,
    );
    boxes.add(
      [0.05, SLAB + 0.2, 0.05],
      [s * 3.08, (SLAB + 0.2) / 2, out + 0.12],
      led,
    );
    boxes.add(
      [0.05, SLAB + 0.55, 0.05],
      [s * 3.62, (SLAB + 0.55) / 2, out + 0.12],
      led,
    );
    boxes.add([0.5, 0.03, 0.5], [s * 1.6, SLAB + 0.13, 1.4], lamp);
    pane(world, [1.55, 3.3], [s * 2.33, 1.65, DOOR_Z - 0.06], glass);
    boxes.add([0.07, 3.3, 0.1], [s * 1.56, 1.65, DOOR_Z - 0.06], metal);
  }
  boxes.add([7.2, 0.5, out + 0.2], [0, SLAB + 0.4, out / 2], metal);
  boxes.add([6.2, 0.05, 0.05], [0, SLAB + 0.12, out + 0.12], led);
  boxes.add([6.2, 0.12, 0.16], [0, 3.35, DOOR_Z], metal);
  pane(world, [6.2, 1], [0, 3.88, DOOR_Z], front);

  // Forecourt: planters, and lines of light in the paving to the door.
  const bushes: Copy[] = [];
  const segments: Copy[] = [];
  const beds: Copy[] = [];
  for (const s of SIDES) {
    for (let i = 0; i < 16; i++)
      bushes.push([
        s * (13.4 + rnd() * 2.6),
        0.26 + rnd() * 0.1,
        2.9 + rnd() * 0.7,
        0.34 + rnd() * 0.18,
        0.3 + rnd() * 0.16,
        0.34 + rnd() * 0.16,
        i,
      ]);
    boxes.add([3.6, 0.26, 1.3], [s * 14.7, 0.13, 3.2], metal);
    boxes.add([3.6, 0.035, 0.035], [s * 14.7, 0.05, 3.87], led);
    for (let z = 3.6; z < 27.6; z += 2) {
      segments.push([s * 2.55, 0.012, z + 0.8]);
      beds.push([s * 2.55, 0.006, z + 0.8]);
    }
  }
  world.add(
    copies(
      new IcosahedronGeometry(1, 1),
      new MeshStandardMaterial({
        color: new Color(0x1c3022),
        roughness: 0.95,
        flatShading: true,
      }),
      bushes,
    ),
    copies(new BoxGeometry(0.075, 0.012, 1.6), path, segments),
    copies(new BoxGeometry(0.17, 0.01, 1.72), metal, beds),
  );
}
