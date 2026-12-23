import {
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
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  SpotLight,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  WebGLRenderTarget,
  type MeshPhysicalMaterial,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import type { Quality } from "@/lib/lobby/types";
import { SPOTS, UPPER, walkAt } from "@/lib/lobby/walk";
import { disposeObject } from "../glb-loader";
import { createBuilding } from "./building";
import { drawn, group } from "./kit";
import { createMaterials, createUniforms, groundShader } from "./materials";
import { addScenery } from "./scenery";
import { blurred } from "./sign";

const NIGHT = 0x0a0d15;
/** Strength of the lamp over each car once the hall is fully lit. */
const SPOT_LIGHT = 11;
/** Less on the plinths: their lamps hang closer, and pale paint burns out. */
const PLINTH_LIGHT = 4.5;
/** Drawn by the camera but left out of the mirror image. */
const UNMIRRORED = 1;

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

type Placed = { holder: Group; model: Object3D; restore(): void };

export type Facade = {
  /** Draws one frame; `dt` in seconds, 0 for a still picture. */
  frame(dt: number): void;
  resize(width: number, height: number, ratio: number): void;
  /** Starts the walk; the time since then comes back from `walked`. */
  walk(): void;
  /** Seconds since the walk began, or null while outside. */
  walked(): number | null;
  /** Where the mouse is, -1 to 1 each way: the camera leans a little. */
  lean(x: number, y: number): void;
  /** Puts a car's model on spot number `spot`, or takes it away. */
  setCar(slug: string, model: Object3D | null, spot: number): void;
  dispose(): void;
};

/**
 * The building at night with its own scene and camera, drawn with the hall's
 * renderer. Plain three, no React: it changes every frame.
 */
export function createFacade(
  gl: WebGLRenderer,
  quality: Quality,
  photos: (string | null)[],
  onRedraw: () => void,
): Facade {
  const high = quality === "high";
  const u = createUniforms();
  const materials = createMaterials(u);
  const scene = new Scene();
  scene.background = new Color(NIGHT);
  const fog = new Fog(NIGHT, 38, 95);
  scene.fog = fog;
  const camera = new PerspectiveCamera(45, 1, 0.1, 220);
  camera.layers.enable(UNMIRRORED);
  const exposure = gl.toneMappingExposure;
  gl.toneMappingExposure = 1.05;

  const { moon } = addScenery(scene, u);
  const building = createBuilding(materials, photos, onRedraw);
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
  const lamps = SPOTS.slice(0, high ? 5 : 3).map((p, i) => {
    const light = new SpotLight(0xfff1dc, 0, 14, 0.62, 0.7, 1.4);
    if (i === 1 || i === 2)
      light.position.set(p.x - Math.sign(p.x) * 1.4, p.y + 4.1, p.z + 2.4);
    else light.position.set(p.x * 0.9, p.y + 4.1, p.z + 3);
    light.userData.strength = i === 1 || i === 2 ? PLINTH_LIGHT : SPOT_LIGHT;
    light.target.position.set(p.x, p.y, p.z);
    scene.add(light, light.target);
    return light;
  });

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
  building.group.visible = ground.visible = false;
  scene.fog = null;
  moon.intensity = 2.2;
  eye.update(gl, scene);
  moon.intensity = 0.9;
  scene.fog = fog;
  building.group.visible = ground.visible = true;
  u.env.value = night.texture;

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

  const cars = new Map<string, Placed>();
  const at = new Vector3();
  const look = new Vector3();
  const mouse = { x: 0, y: 0, toX: 0, toY: 0 };
  let width = 1;
  let height = 1;
  let seconds: number | null = null;
  let disposed = false;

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
    building.setRows(w.rows);
    const lit = (w.inside - 0.55) / 0.45;
    building.setWalls(0.71 + lit * 0.24);
    for (const light of lamps)
      light.intensity = light.userData.strength * (0.6 + lit * 0.4);
    return w.along;
  }

  return {
    frame(dt) {
      if (disposed) return;
      // Things that only move for show never jump, however slow the machine.
      const calm = Math.min(dt, 0.05);
      u.t.value += calm;
      if (dt > 0) {
        building.turntable.rotation.y += calm * 0.09;
        const follow = 1 - Math.exp(-calm * 3.5);
        mouse.x += (mouse.toX - mouse.x) * follow;
        mouse.y += (mouse.toY - mouse.y) * follow;
      }
      if (seconds !== null) seconds += dt;
      place(applyWalk(seconds ?? 0));
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
      mirror(gl, scene, camera);
      if (composer) composer.render(dt);
      else gl.render(scene, camera);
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
    lean(x, y) {
      mouse.toX = x;
      mouse.toY = y;
    },
    setCar(slug, model, spot) {
      const old = cars.get(slug);
      if (old?.model === model) return;
      if (old) {
        cars.delete(slug);
        old.holder.removeFromParent();
        letGo(old);
      }
      const p = SPOTS[spot];
      if (!model || !p) return;
      const holder =
        spot === 0
          ? group(building.turntable, 0, p.y, 0)
          : group(building.group, p.x, p.y + (spot < 3 ? 0 : 0.03), p.z);
      holder.rotation.y = p.r;
      const patch = new Mesh(shadowShape, shadow);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.034;
      const plain = plainGlass(model);
      // Hardly anything of the cars upstairs shows in the paving.
      const upstairs = p.y >= UPPER;
      if (upstairs) model.traverse((node) => node.layers.set(UNMIRRORED));
      const restore = () => {
        plain();
        if (upstairs) model.traverse((node) => node.layers.set(0));
      };
      const placed = { holder, model, restore };
      cars.set(slug, placed);
      // Prepare its materials first, or the picture halts when it appears.
      const show = () => {
        if (disposed || cars.get(slug) !== placed) return;
        holder.add(model, patch);
        onRedraw();
      };
      void gl.compileAsync(model, camera, scene).then(show, show);
    },
    dispose() {
      disposed = true;
      // The models belong to the loader.
      for (const car of cars.values()) letGo(car);
      cars.clear();
      gl.toneMappingExposure = exposure;
      disposeObject(scene);
      shadow.map?.dispose();
      shadow.dispose();
      shadowShape.dispose();
      ground.dispose();
      night.dispose();
      environment.dispose();
      for (const pass of composer?.passes ?? []) pass.dispose();
      composer?.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}

/** Gives a model back; the hall may have taken it already. */
function letGo({ holder, model, restore }: Placed) {
  if (model.parent === holder) holder.remove(model);
  restore();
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
