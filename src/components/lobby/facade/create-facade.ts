import {
  BoxGeometry,
  type Camera,
  CatmullRomCurve3,
  Color,
  CubeCamera,
  DoubleSide,
  Fog,
  Group,
  HalfFloatType,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  SpotLight,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import {
  floorOf,
  SPOT_IDS,
  spotOf,
  UPPER,
  type Floor,
  type Spot,
  type SpotId,
} from "@/lib/lobby/spots";
import type { Quality, Vec3 } from "@/lib/lobby/types";
import { floorHides } from "@/lib/lobby/view";
import { WALK_SECONDS, walkAt } from "@/lib/lobby/walk";
import { hallMood, toward, wakeAt } from "@/lib/lobby/wake";
import { colorChanges, eachMaterial } from "@/components/three/materials";
import { disposeObject } from "../glb-loader";
import { createCarLamps, softDisc, type CarLamps } from "./car-lamps";
import { createBuilding } from "./building";
import { drawn, group } from "./kit";
import { createMaterials, createUniforms, groundShader } from "./materials";
import { addScenery } from "./scenery";
import { blurred } from "./sign";
import { createStandIns, type StandIn } from "./stand-in";
import { createVisitor, type Stand } from "./visitor";

const NIGHT = 0x0a0d15;
/** Strength of the lamp over each car once the hall is fully lit. */
const SPOT_LIGHT = 11;
/** Less on the plinths: their lamps hang closer, and pale paint burns out. */
const PLINTH_LIGHT = 4.5;
/** Drawn by the camera but left out of the mirror image. */
const UNMIRRORED = 1;
const SHADOW = "shadow";
/** How much darker a car gets that the brand filter leaves out. */
const FAINT = 0.92;
const FAINT_SECONDS = 0.5;
const LAMPS_OUT_SECONDS = 0.4;
const DIM_SECONDS = 1.1;
const UNDIM_SECONDS = 0.7;

const vectors = (list: [number, number, number][]) =>
  list.map((p) => new Vector3(...p));
/** The way in: from the forecourt, under the sign, through the doors. */
const PATH = new CatmullRomCurve3(
  vectors([
    [0, 5, 31],
    [0, 2.9, 17],
    [0, 1.75, 8.2],
    [0, 1.7, 4.2],
    [0, 2.1, -0.6],
    [0, 2.5, -2.2],
    [0, 2.35, -3],
  ]),
  false,
  "centripetal",
);
const LOOK = new CatmullRomCurve3(
  vectors([
    [0, 4.3, 0],
    [0, 3.4, 0],
    [0, 2.1, 0],
    [0, 1.9, -6],
    [0, 1.9, -13],
    [0, 2, -14],
    [0, 1.35, -14.5],
  ]),
  false,
  "catmullrom",
  0.4,
);

/** A car of the hall: its place, and its photo while there is no model. */
export type HallCar = { slug: string; spot: SpotId; photo: string | null };

type Placed = {
  spot: Spot;
  /** Turns the way the car stands. */
  holder: Group;
  standIn: StandIn;
  model: Object3D | null;
  restore(): void;
  lamps: CarLamps | null;
  /** Strength of its lamps, and how far the filter has darkened it, 0 to 1. */
  glow: number;
  faint: number;
  /** The visitor's paint: colour by material name. */
  paint: Record<string, string | null>;
  /** Colours on their way to the paint. */
  tints: { color: Color; to: Color }[];
};

export type Facade = {
  /**
   * Draws one frame; `dt` in seconds, 0 for a still picture. False: not yet,
   * the graphics card still prepares the materials (then `onRedraw` is called).
   */
  frame(dt: number): boolean;
  resize(width: number, height: number, ratio: number): void;
  /** Starts the walk; the time since then comes back from `walked`. */
  walk(): void;
  /** Seconds since the walk began, or null while outside. */
  walked(): number | null;
  /** Inside, at `stand`; `flight` null: at once. */
  go(stand: Stand, flight: { way: Vec3[]; seconds: number } | null): void;
  inside(): boolean;
  /** On the way from one place in the hall to another. */
  flying(): boolean;
  /** The visitor drags the picture by so many pixels. */
  turn(dx: number, dy: number): void;
  /** Closes the lens by so many degrees, or opens it (below 0). */
  zoom(degrees: number): void;
  /**
   * Lamps for the cars of this floor. `picked`, the car the visitor is at,
   * switches its own on while the hall around it gets darker.
   */
  light(floor: Floor, picked: SpotId | null): void;
  /** Darkens all cars but these; null: none. */
  only(slugs: string[] | null): void;
  /** Paints a car: colour by material name, null for the model's own. */
  paint(slug: string, colors: Record<string, string | null>): void;
  /** Where the mouse is, -1 to 1 each way: the camera leans a little. */
  lean(x: number, y: number): void;
  /** The car at a point of the picture, in pixels. */
  carAt(x: number, y: number): string | null;
  /** Where in the picture the point above a car is; null when out of sight. */
  above(slug: string): [number, number] | null;
  /** Puts a car's model on its place, or takes it away. */
  setModel(slug: string, model: Object3D | null): void;
  /** How much of it has come, 0 to 1, or "none": no model will come. */
  setProgress(slug: string, progress: number | "none"): void;
  dispose(): void;
};

/**
 * The showroom at night: the forecourt, the way in and the hall itself are one
 * scene. Plain three, no React: it changes every frame.
 */
export function createFacade(
  gl: WebGLRenderer,
  camera: PerspectiveCamera,
  quality: Quality,
  list: HallCar[],
  onRedraw: () => void,
): Facade {
  const high = quality === "high";
  const u = createUniforms();
  const materials = createMaterials(u);
  const scene = new Scene();
  scene.background = new Color(NIGHT);
  const fog = new Fog(NIGHT, 38, 95);
  scene.fog = fog;
  camera.near = 0.1;
  camera.far = 220;
  camera.layers.enable(UNMIRRORED);
  // Asking for errors makes the page wait for the graphics card.
  gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const exposure = gl.toneMappingExposure;
  gl.toneMappingExposure = 1.05;

  const { moon } = addScenery(scene, u);
  const scenery = [...scene.children];
  const building = createBuilding(
    materials,
    list.map((c) => c.spot),
    list.flatMap((c) => c.photo ?? []).slice(0, 2),
    onRedraw,
  );
  scene.add(building.group);

  // Light for the paint: three strips overhead and soft light around.
  const studio = new Scene();
  studio.background = new Color(0x06070a);
  const soft = (
    [w, h]: [number, number],
    at: [number, number, number],
    strength: number,
    color = 0xffffff,
  ) => {
    const panel = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(strength),
        side: DoubleSide,
      }),
    );
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  };
  for (const x of [-5, 0, 5]) soft([1.1, 16], [x, 8, 0], 9);
  soft([18, 4], [0, 4, 13], 2.2, 0xffe9cc);
  soft([14, 3], [-13, 3, 0], 1.8);
  soft([14, 3], [13, 3, 0], 1.8);
  soft([30, 30], [0, -6, 0], 0.12);
  const pmrem = new PMREMGenerator(gl);
  const environment = pmrem.fromScene(studio, 0.03);
  pmrem.dispose();
  disposeObject(studio);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.8;
  scene.add(new HemisphereLight(0x9db2d6, 0x2a2119, 0.35));
  const porch = new PointLight(0xffd9a0, 14, 14, 1.6);
  porch.position.set(0, 4.7, 4.4);
  scene.add(porch);

  // A fixed number of lamps: adding one later would recompile every material.
  // They hang over the cars of the visitor's floor.
  const lamps = Array.from({ length: high ? 5 : 3 }, () => {
    const light = new SpotLight(0xfff1dc, 0, 14, 0.62, 0.7, 1.4);
    scene.add(light, light.target);
    return { light, strength: 0, spot: null as SpotId | null };
  });
  let lit = 0.6;
  let floorLit: Floor | null = null;
  /** The cars the brand filter shows; null: all. */
  let shown: Set<string> | null = null;
  function hangLamps(floor: Floor | null, first: SpotId | null) {
    floorLit = floor;
    const rank = ({ slug, spot }: HallCar) =>
      (spot === first ? -200 : 0) +
      (shown?.has(slug) === false ? 50 : 0) +
      (floor && floorOf(spotOf(spot)) !== floor ? 100 : 0) +
      SPOT_IDS.indexOf(spot);
    const wanted = list.toSorted((a, b) => rank(a) - rank(b));
    lamps.forEach((lamp, i) => {
      const spot = wanted[i]?.spot;
      lamp.strength = 0;
      lamp.spot = spot ?? null;
      if (spot) {
        const { x, y, z, r } = spotOf(spot);
        const plinth = spot === "T4" || spot === "T5";
        // At the sides the lamp hangs right over the car: clear of the slab, and
        // its reflection in the paint does not blind the visitor.
        if (plinth)
          lamp.light.position.set(x - Math.sign(x) * 1.4, y + 4.1, z + 2.4);
        else if (Math.abs(x) > 11)
          lamp.light.position.set(
            x + Math.sin(r) * 0.6,
            y + 4.1,
            z + Math.cos(r) * 0.6,
          );
        else lamp.light.position.set(x * 0.9, y + 4.1, z + 3);
        lamp.light.target.position.set(x, y, z);
        lamp.strength = plinth ? PLINTH_LIGHT : SPOT_LIGHT;
      }
      lamp.light.intensity = lamp.strength * lit;
    });
  }
  hangLamps(null, null);

  const ground = new Reflector(new PlaneGeometry(190, 170), {
    shader: groundShader(high ? 10 : 6, high ? 1 : 0.55),
    textureWidth: 16,
    textureHeight: 16,
    multisample: 0,
    clipBias: 0.002,
  });
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -10;
  scene.add(ground);
  // The mirror image is drawn before the picture and not in the middle of it:
  // nested, three takes the lights for new ones and checks every material twice
  // a frame, which cost a slow processor a third of its time.
  const mirror = ground.onBeforeRender.bind(ground) as unknown as (
    ...args: [WebGLRenderer, Scene, PerspectiveCamera]
  ) => void;
  ground.onBeforeRender = () => {};
  (ground as unknown as { getReflectionCamera(c: Camera): Camera })
    .getReflectionCamera(camera)
    .layers.disable(UNMIRRORED);
  // Reflector copied the shader's values: share ours instead.
  const floor = (ground.material as unknown as { uniforms: typeof u }).uniforms;
  for (const name of ["t", "run", "inside", "door", "far"] as const)
    floor[name] = u[name];

  // What the glass mirrors: the night around, taken once without the building.
  const night = new WebGLCubeRenderTarget(high ? 512 : 256, {
    type: HalfFloatType,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
  const eye = new CubeCamera(0.1, 220, night);
  eye.position.set(0, 4.4, 4);
  function takeNight() {
    building.group.visible = ground.visible = false;
    scene.fog = null;
    moon.intensity = 2.2;
    eye.update(gl, scene);
    moon.intensity = 0.9;
    scene.fog = fog;
    building.group.visible = ground.visible = true;
    u.env.value = night.texture;
  }

  // A soft dark patch under each car.
  const shadow = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: drawn(128, 256, (c, w, h) => {
      const block = document.createElement("canvas");
      block.width = w;
      block.height = h;
      block.getContext("2d")?.fillRect(28, 28, w - 56, h - 56);
      blurred(c, block, 16, "rgba(0,0,0,.92)");
    }),
  });
  const shadowShape = new PlaneGeometry(3, 6);

  // Bloom for the lines of light. Phones draw straight to the screen.
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  if (high) {
    composer = new EffectComposer(
      gl,
      new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }),
    );
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new Vector2(1, 1), 0.28, 0.5, 1);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Every car's place: under a cover, until its model comes.
  const cars = new Map<string, Placed>();
  const disc = softDisc();
  const standIn = createStandIns(materials.led, onRedraw);
  /** Where a car can be pointed at; never drawn. */
  const targets = new Group();
  const reach = new BoxGeometry(2.4, 1.7, 5);
  for (const { slug, spot: id, photo } of list) {
    const spot = spotOf(id);
    const holder =
      id === "T1"
        ? group(building.turntable, 0, spot.y, 0)
        : group(
            building.group,
            spot.x,
            spot.y + (id === "T4" || id === "T5" ? 0 : 0.03),
            spot.z,
          );
    holder.rotation.y = spot.r;
    const stand = standIn(photo);
    holder.add(stand.group);
    // Hardly anything of the cars upstairs shows in the paving.
    if (spot.y >= UPPER)
      stand.group.traverse((node) => node.layers.set(UNMIRRORED));
    const target = group(targets, spot.x, spot.y + 0.85, spot.z);
    target.rotation.y = spot.r;
    const box = new Mesh(reach);
    box.name = slug;
    target.add(box);
    cars.set(slug, {
      spot,
      holder,
      standIn: stand,
      model: null,
      restore: () => {},
      lamps: null,
      glow: 0,
      faint: 0,
      paint: {},
      tints: [],
    });
  }
  targets.updateMatrixWorld();

  // Every material is handed to the graphics card at once and drawn when all
  // are ready: one by one, each at its first use, took it a second and more.
  const passes = new Group();
  for (const material of [
    bloom?.materialHighPassFilter,
    ...(bloom?.separableBlurMaterials ?? []),
    bloom?.compositeMaterial,
    bloom?.blendMaterial,
  ])
    if (material) passes.add(new Mesh(shadowShape, material));
  // A material's program depends on where it is drawn to.
  const outputs = composer
    ? [composer.readBuffer]
    : [null, ground.getRenderTarget()];
  function prepare(object: Object3D): Promise<unknown> {
    const waits = outputs.map((output) => {
      gl.setRenderTarget(output);
      return gl.compileAsync(object, camera, scene);
    });
    gl.setRenderTarget(null);
    return Promise.all(waits).then(() => caughtUp(gl));
  }
  let ready = false;
  const start = () => {
    if (disposed) return;
    takeNight();
    ready = true;
    onRedraw();
  };
  scene.fog = null;
  gl.setRenderTarget(night);
  const forNight = scenery.map((part) => gl.compileAsync(part, camera, scene));
  scene.fog = fog;
  // The glow is drawn into textures, never straight to the screen.
  if (composer) gl.setRenderTarget(composer.readBuffer);
  const forGlow = gl.compileAsync(passes, camera);
  void Promise.all([...forNight, forGlow, prepare(scene)]).then(start, start);

  const ray = new Raycaster();
  const point = new Vector3();
  const visitor = createVisitor(camera);
  let inside = false;
  /** The mouse's lean comes back slowly after the walk. */
  let eased = 0;

  const at = new Vector3();
  const look = new Vector3();
  const mouse = { x: 0, y: 0, toX: 0, toY: 0 };
  let width = 1;
  let height = 1;
  let seconds: number | null = null;
  let disposed = false;
  /** The car the visitor is at, and for how long; its lamps come on. */
  let picked: SpotId | null = null;
  let pickedFor = 0;
  /** The last one, while the hall gets light again. */
  let lastPicked: SpotId | null = null;
  let mood = 0;
  let relight = false;
  let rows: number[] = [];

  /** Moves the hall's lights on by `dt` seconds; 0: to where they will end. */
  function advance(dt: number) {
    const step = (seconds: number) => (dt > 0 ? dt / seconds : 1);
    pickedFor = dt > 0 ? pickedFor + dt : Infinity;
    const wanted = picked ? 1 : 0;
    if (mood !== wanted) {
      mood = toward(mood, wanted, step(picked ? DIM_SECONDS : UNDIM_SECONDS));
      relight = true;
    }
    for (const [slug, car] of cars) {
      const faint = shown?.has(slug) === false ? 1 : 0;
      if (car.faint !== faint) {
        car.faint = toward(car.faint, faint, step(FAINT_SECONDS));
        relight = true;
      }
      const glow =
        car.spot.id === picked
          ? wakeAt(pickedFor)
          : toward(car.glow, 0, step(LAMPS_OUT_SECONDS));
      if (car.glow !== glow) car.lamps?.set((car.glow = glow));
      car.tints = car.tints.filter(({ color, to }) => {
        const off =
          Math.abs(color.r - to.r) +
          Math.abs(color.g - to.g) +
          Math.abs(color.b - to.b);
        if (dt > 0 && off > 0.004) {
          color.lerp(to, 1 - Math.exp(-dt * 6));
          return true;
        }
        color.copy(to);
        return false;
      });
    }
    if (relight) setMood();
  }

  function setMood() {
    relight = false;
    const m = hallMood(mood);
    building.setRows(rows.map((row) => row * m.rows));
    building.setWalls(m.walls);
    u.inside.value = m.inside;
    scene.environmentIntensity = m.studio;
    const faint = new Map<SpotId, number>();
    for (const car of cars.values()) {
      faint.set(car.spot.id, car.faint);
      if (car.model) shade(car.model, car.faint);
    }
    for (const { light, strength, spot } of lamps)
      light.intensity =
        strength *
        lit *
        (1 - FAINT * ((spot && faint.get(spot)) ?? 0)) *
        (spot !== null && spot === lastPicked ? m.picked : m.others);
  }

  /**
   * A darkened car also mirrors less of the studio's light. Three has a
   * strength for each material only when it has the light as its own.
   */
  function shade(model: Object3D, faint: number) {
    eachMaterial(model, (material) => {
      const m = material as MeshStandardMaterial;
      if (!m.isMeshStandardMaterial) return;
      m.envMap = faint > 0 ? environment.texture : null;
      m.envMapIntensity = scene.environmentIntensity * (1 - FAINT * faint);
    });
  }

  /** The camera, `along` its path (0 to 1), fitted to the screen's shape. */
  function place(along: number) {
    const aspect = width / height;
    const upright = aspect < 0.8;
    PATH.getPoint(along, at);
    LOOK.getPoint(along, look);
    // Further back on narrow screens, until the whole front fits.
    const fit = Math.min(1, aspect / 1.6);
    const back =
      Math.max(0, 1 - along / 0.3) * (fit < 1 ? (1 / fit - 1) * 16 : 6);
    at.z += back;
    at.y += back * 0.07;
    u.far.value = back;
    fog.near = 38 + back;
    fog.far = 95 + back;
    const outside = 1 - Math.min(1, along / 0.3);
    camera.position.set(
      at.x + mouse.x * 1.5 * outside,
      at.y + mouse.y * 0.55 * outside,
      at.z,
    );
    camera.lookAt(look);
    camera.fov = upright ? 56 + along * 10 : 45 + along * 17;
    // The building stands right of the text (below it on phones), and comes to
    // the middle on the way in.
    const wide = aspect > 1.25;
    const h = wide || upright ? Math.max(0, 1 - along / 0.42) : 0;
    const shift = h * h * (3 - 2 * h);
    if (shift > 0.001)
      camera.setViewOffset(
        width,
        height,
        wide ? -width * 0.112 * shift : 0,
        -height * (wide ? 0.035 : 0.075) * shift,
        width,
        height,
      );
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function applyWalk(t: number): number {
    const w = walkAt(t);
    u.run.value = w.run;
    u.dusk.value = w.dusk;
    u.door.value = w.door;
    u.inside.value = w.inside;
    moon.intensity = w.moon;
    porch.intensity = w.porch;
    building.setDoor(w.door);
    building.setRows((rows = w.rows));
    const awake = (w.inside - 0.55) / 0.45;
    building.setWalls(0.71 + awake * 0.24);
    lit = 0.6 + awake * 0.4;
    for (const { light, strength } of lamps) light.intensity = strength * lit;
    return w.along;
  }

  return {
    frame(dt) {
      if (disposed || !ready) return false;
      // Things that only move for show never jump, however slow the machine.
      const calm = Math.min(dt, 0.05);
      u.t.value += calm;
      if (dt > 0) {
        if (picked !== "T1") building.turntable.rotation.y += calm * 0.09;
        const follow = 1 - Math.exp(-calm * 3.5);
        mouse.x += (mouse.toX - mouse.x) * follow;
        mouse.y += (mouse.toY - mouse.y) * follow;
      }
      if (inside) {
        eased = dt > 0 ? Math.min(1, eased + calm) : 0;
        advance(dt);
        // A slow machine still arrives in time, in fewer steps.
        visitor.place(dt, width, height, [
          mouse.x * 0.22 * eased,
          mouse.y * 0.1 * eased,
        ]);
      } else {
        if (seconds !== null) seconds += dt;
        place(applyWalk(seconds ?? 0));
      }
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      mirror(gl, scene, camera);
      if (composer) composer.render(dt);
      else gl.render(scene, camera);
      return true;
    },
    resize(w, h, ratio) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      camera.aspect = width / height;
      composer?.setPixelRatio(ratio);
      composer?.setSize(width, height);
      bloom?.setSize((width * ratio) / 2, (height * ratio) / 2);
      const share = ratio * (high ? 0.6 : 0.45);
      ground
        .getRenderTarget()
        .setSize(Math.round(width * share), Math.round(height * share));
    },
    walk() {
      seconds ??= 0;
    },
    walked: () => seconds,
    go(stand, flight) {
      if (!inside) {
        inside = true;
        applyWalk(WALK_SECONDS);
        relight = true;
        // The lines of light have led the way: the forecourt is calm again.
        u.run.value = 0;
        u.dusk.value = 1;
        u.far.value = 0;
        fog.near = 38;
        fog.far = 95;
      }
      visitor.go(stand, flight);
      if (!flight) visitor.place(0, width, height, [0, 0]);
    },
    inside: () => inside,
    flying: () => visitor.flying(),
    turn: (dx, dy) => visitor.turn(dx, dy),
    zoom: (degrees) => visitor.zoom(degrees),
    light(floor, spot) {
      if (spot !== picked) pickedFor = 0;
      picked = spot;
      lastPicked = spot ?? lastPicked;
      hangLamps(floor, spot);
      relight = true;
    },
    only(slugs) {
      shown = slugs && new Set(slugs);
      hangLamps(floorLit, picked);
      relight = true;
    },
    paint(slug, colors) {
      const car = cars.get(slug);
      if (!car) return;
      car.paint = colors;
      if (car.model) car.tints = colorChanges(car.model, colors);
    },
    lean(x, y) {
      mouse.toX = x;
      mouse.toY = y;
    },
    carAt(x, y) {
      ray.setFromCamera(
        new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
        camera,
      );
      const eye = camera.position.toArray();
      const hit = ray
        .intersectObjects(targets.children)
        .find((h) => !floorHides(eye, h.point.toArray()));
      return hit?.object.name ?? null;
    },
    above(slug) {
      const car = cars.get(slug);
      if (!car) return null;
      const { x, y, z } = car.spot;
      if (floorHides(camera.position.toArray(), [x, y + 1, z])) return null;
      point.set(x, y + 1.75, z).project(camera);
      if (point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1)
        return null;
      return [(point.x / 2 + 0.5) * width, (0.5 - point.y / 2) * height];
    },
    setProgress(slug, progress) {
      const car = cars.get(slug);
      if (progress === "none") car?.standIn.showPhoto();
      else car?.standIn.setProgress(progress);
    },
    setModel(slug, model) {
      const car = cars.get(slug);
      if (!car || car.model === model) return;
      if (car.model) letGo(car);
      car.model = model;
      if (!model) return;
      const plain = plainGlass(model);
      const soft = softenGloss(model);
      for (const { color, to } of colorChanges(model, car.paint))
        color.copy(to);
      car.lamps = createCarLamps(model, disc, UNMIRRORED);
      const lampGroup = car.lamps.group;
      const upstairs = car.spot.y >= UPPER;
      if (upstairs) model.traverse((node) => node.layers.set(UNMIRRORED));
      car.restore = () => {
        soft();
        plain();
        if (upstairs) model.traverse((node) => node.layers.set(0));
      };
      // Prepare its materials first, or the picture halts when it appears.
      const show = () => {
        if (disposed || car.model !== model) return;
        const patch = new Mesh(shadowShape, shadow);
        patch.name = SHADOW;
        patch.rotation.x = -Math.PI / 2;
        patch.position.y = 0.034;
        car.holder.add(model, patch, lampGroup);
        car.lamps?.set(car.glow);
        relight = true;
        car.standIn.group.visible = false;
        onRedraw();
      };
      // Seen while it is prepared, or its materials would be passed over.
      lampGroup.visible = true;
      void Promise.all([prepare(model), prepare(lampGroup)]).then(show, show);
    },
    dispose() {
      disposed = true;
      // The models belong to the loader.
      for (const car of cars.values()) letGo(car);
      cars.clear();
      reach.dispose();
      camera.clearViewOffset();
      gl.toneMappingExposure = exposure;
      disposeObject(scene);
      shadow.map?.dispose();
      shadow.dispose();
      shadowShape.dispose();
      disc.dispose();
      ground.dispose();
      night.dispose();
      environment.dispose();
      for (const pass of composer?.passes ?? []) pass.dispose();
      composer?.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}

/**
 * Resolves when the graphics card has done what it was told so far. Where it
 * cannot say that a material is ready (no KHR_parallel_shader_compile), the
 * first drawing would otherwise freeze the page until all of them are.
 */
async function caughtUp(gl: WebGLRenderer) {
  const context = gl.getContext() as WebGL2RenderingContext;
  const fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  context.flush();
  while (
    !context.isContextLost() &&
    context.getSyncParameter(fence, context.SYNC_STATUS) !== context.SIGNALED
  )
    await new Promise((done) => setTimeout(done, 16));
  context.deleteSync(fence);
}

/** Gives a model back, and covers the place again. */
function letGo(car: Placed) {
  if (car.model?.parent === car.holder) car.holder.remove(car.model);
  car.holder.getObjectByName(SHADOW)?.removeFromParent();
  car.standIn.group.visible = true;
  car.lamps?.dispose();
  car.lamps = null;
  car.tints = [];
  if (car.model)
    eachMaterial(car.model, (m) => {
      if ("envMap" in m) m.envMap = null;
    });
  car.restore();
  car.restore = () => {};
  car.model = null;
}

/** The least roughness of what lamps shine on in the hall. */
const LEAST_ROUGHNESS = 0.35;

/**
 * Paint and chrome smoother than this turn a lamp's reflection into a tiny spot
 * so bright that the bloom makes a white glare of it. Returns how to put it back.
 */
function softenGloss(model: Object3D): () => void {
  const undo: (() => void)[] = [];
  eachMaterial(model, (material) => {
    const m = material as MeshPhysicalMaterial;
    if (!m.isMeshStandardMaterial) return;
    const { roughness, clearcoatRoughness } = m;
    m.roughness = Math.max(roughness, LEAST_ROUGHNESS);
    // Only physical materials have a clear coat.
    if (m.isMeshPhysicalMaterial)
      m.clearcoatRoughness = Math.max(clearcoatRoughness, LEAST_ROUGHNESS);
    undo.push(() => {
      m.roughness = roughness;
      if (m.isMeshPhysicalMaterial) m.clearcoatRoughness = clearcoatRoughness;
    });
  });
  return () => undo.forEach((run) => run());
}

/**
 * See-through car glass needs an extra pass over the whole scene; behind the
 * front, dark tinted glass looks the same. Returns how to put it back.
 */
function plainGlass(model: Object3D): () => void {
  const undo: (() => void)[] = [];
  model.traverse((node) => {
    const mesh = node as Partial<Mesh>;
    for (const material of [mesh.material ?? []].flat()) {
      const m = material as MeshPhysicalMaterial;
      if (!m.transmission) continue;
      const { transmission, transparent, opacity } = m;
      const color = m.color.clone();
      m.transmission = 0;
      m.transparent = true;
      m.opacity = 0.5;
      m.color.set(0x0b0d10);
      undo.push(() => {
        Object.assign(m, { transmission, transparent, opacity });
        m.color.copy(color);
        m.needsUpdate = true;
      });
    }
  });
  return () => undo.forEach((run) => run());
}
