import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Scene,
} from "three";
import { copies, drawn, random, type Copy } from "./kit";
import { mistMaterial, type Uniforms } from "./materials";

/** Three ridges behind the building: depth, colour, lights of the town on it. */
const RIDGES = [
  { z: -122, color: 0x131b2c, lights: 150, rough: 0.35 },
  { z: -106, color: 0x0d1421, lights: 210, rough: 0.35 },
  { z: -90, color: 0x080d15, lights: 60, rough: 1.7 },
];

function ridgeHeight(x: number, ridge: number): number {
  if (ridge === 0)
    return 31 + Math.sin(x * 0.021 + 1.1) * 7 + Math.sin(x * 0.063) * 2.2;
  if (ridge === 1)
    return 24 + Math.sin(x * 0.027 + 3.6) * 6 + Math.sin(x * 0.085) * 1.6;
  return 17 + Math.sin(x * 0.034 + 0.6) * 4 + Math.sin(x * 0.11) * 1.2;
}

/** Pines close to the forecourt, mirrored left and right: x, z, height. */
const NEAR_PINES: [number, number, number][] = [
  [15.4, 10.2, 8.2],
  [18.6, 7.4, 11],
  [21.5, 3, 12.6],
  [24.5, -3, 14],
  [22.4, -9, 12],
  [27, 4, 13],
  [29, -10, 15.5],
  [17.6, 13.4, 6.6],
];

/** Night over Đà Lạt: sky, hills with the town's lights, pines, mist, moon. */
export function addScenery(
  scene: Scene,
  u: Uniforms,
): { moon: DirectionalLight } {
  const rnd = random(7);

  scene.add(
    new Mesh(
      new SphereGeometry(150, 32, 16),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec3 p;
          void main() {
            p = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 p;
          void main() {
            float y = max(p.y, 0.);
            vec3 c = mix(vec3(.035, .05, .095), vec3(.006, .009, .022), smoothstep(0., .55, y));
            c += vec3(.05, .03, .014) * exp(-y * 11.);
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );

  // The wood between the hills and the building.
  const wood: Copy[] = [];
  for (let i = 0; i < 150; i++) {
    const a = (rnd() - 0.5) * 2.5;
    const r = 48 + rnd() * 30;
    const s = 6 + rnd() * 9;
    for (let k = 0; k < 3; k++) {
      const width = s * (0.2 - k * 0.045);
      wood.push([
        Math.sin(a) * r,
        s * (0.32 + k * 0.24),
        -8 - Math.cos(a) * r * 0.75,
        width,
        s * 0.42,
        width,
        i,
      ]);
    }
  }
  scene.add(
    copies(
      new ConeGeometry(1, 1, 7),
      new MeshBasicMaterial({ color: 0x070b10, fog: false }),
      wood,
    ),
  );

  const town = new Group();
  const lights: number[] = [];
  const tints: number[] = [];
  RIDGES.forEach(({ z, color, lights: count, rough }, ridge) => {
    const line = new Shape();
    line.moveTo(-150, -5);
    for (let x = -150; x <= 150; x += 2)
      line.lineTo(x, ridgeHeight(x, ridge) + rnd() * rough);
    line.lineTo(150, -5);
    const hill = new Mesh(
      new ShapeGeometry(line),
      new MeshBasicMaterial({ color, fog: false }),
    );
    hill.position.z = z;
    town.add(hill);
    for (let k = 0; k < count; k++) {
      const x = Math.sin(k * 2.4) * 70 + (rnd() - 0.5) * 70;
      lights.push(x, ridgeHeight(x, ridge) - 1.5 - rnd() * rnd() * 13, z + 0.6);
      const tint = new Color(rnd() < 0.78 ? 0xffc27a : 0xdfe9ff);
      tint.multiplyScalar(0.45 + rnd() * 1.1);
      tints.push(tint.r, tint.g, tint.b);
    }
  });
  const points = new BufferGeometry();
  points.setAttribute("position", new Float32BufferAttribute(lights, 3));
  points.setAttribute("color", new Float32BufferAttribute(tints, 3));
  const dot = drawn(32, 32, (c, w) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.35, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
  town.add(
    new Points(
      points,
      new PointsMaterial({
        size: 1.15,
        map: dot,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: AdditiveBlending,
      }),
    ),
  );

  const mist = (
    parent: Scene | Group,
    [w, h]: [number, number],
    [x, y, z]: [number, number, number],
    strength: number,
    speed: number,
  ) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      mistMaterial(u, strength, speed),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  mist(town, [300, 20], [0, 25, -112], 0.5, 0.05);
  mist(town, [300, 17], [0, 16, -94], 0.55, -0.035);
  scene.add(town);
  // The same hills behind the visitor, seen only in the glass.
  const behind = town.clone();
  behind.rotation.y = Math.PI;
  scene.add(behind);

  const needles: Copy[] = [];
  const trunks: Copy[] = [];
  for (const side of [-1, 1])
    for (const [x, z, height] of NEAR_PINES) {
      const px = side * (x + rnd() * 0.9);
      const pz = z + rnd() * 1.4;
      trunks.push([px, height * 0.13, pz, 0.16, height * 0.3, 0.16]);
      for (let k = 0; k < 7; k++) {
        const up = k / 6;
        const width = () => height * (0.19 - 0.15 * up) * (0.9 + rnd() * 0.2);
        needles.push([
          px,
          height * (0.2 + up * 0.7),
          pz,
          width(),
          height * 0.2,
          width(),
          k * 1.3 + x,
        ]);
      }
    }
  scene.add(
    copies(
      new ConeGeometry(1, 1, 9),
      new MeshStandardMaterial({
        color: 0x24402f,
        roughness: 1,
        flatShading: true,
      }),
      needles,
    ),
    copies(
      new CylinderGeometry(1, 1.25, 1, 6),
      new MeshStandardMaterial({ color: 0x2a2019, roughness: 1 }),
      trunks,
    ),
  );
  for (const side of [-1, 1]) {
    mist(scene, [19, 4.2], [side * 27, 1.7, 8.8], 0.34, side * -0.042);
    mist(scene, [19, 4.2], [side * 29, 1.7, 1.5], 0.4, side * 0.03);
  }

  const moon = new DirectionalLight(0x9fb8ea, 0.9);
  moon.position.set(-24, 30, 26);
  scene.add(moon);
  return { moon };
}
