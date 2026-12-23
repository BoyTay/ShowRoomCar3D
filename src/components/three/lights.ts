import {
  Color,
  Vector3,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import type { Vec3 } from "@/lib/lobby/types";
import { eachMaterial } from "./materials";

/** Materials of a model that light up, and the colour of those without their own. */
export const LIGHT_COLORS = {
  light_front: "#fff1dc",
  light_rear: "#ff0804",
} as const;
export type LightName = keyof typeof LIGHT_COLORS;

/**
 * White lamps burn out to white; red ones must stay lower, or tone mapping
 * turns them orange.
 */
const INTENSITY: Record<LightName, number> = {
  light_front: 5,
  light_rear: 0.9,
};
/** One glow per this many metres of lamp. */
const CELL = 0.14;
/** Glows float this far off the lamp, so the lamp does not cut them. */
const LIFT = 0.04;

const isLight = (name: string): name is LightName => name in LIGHT_COLORS;

/** Whether any of a model's materials is a lamp. */
export const hasLights = (materials: string[]) => materials.some(isLight);

/** The model's own glow, kept because switching off blackens it. */
const ownGlow = new WeakMap<MeshStandardMaterial, Color>();

/** Switches every lamp of the model on or off. */
export function setLights(root: Object3D, on: boolean): void {
  eachMaterial(root, (m) => {
    const { name } = m;
    if (!isLight(name) || !("emissive" in m)) return;
    const lamp = m as MeshStandardMaterial;
    let own = ownGlow.get(lamp);
    if (!own) {
      own = lamp.emissive.clone();
      if (own.getHex() === 0) own.set(LIGHT_COLORS[name]);
      ownGlow.set(lamp, own);
    }
    if (on) lamp.emissive.copy(own);
    else lamp.emissive.set(0);
    lamp.emissiveIntensity = INTENSITY[name];
  });
}

/**
 * Fades the lamps of a model between how it came (0) and lit (1), for the hall,
 * where cars at rest keep the glow of their own.
 */
export function lampFader(root: Object3D): (strength: number) => void {
  const lamps: { lamp: MeshStandardMaterial; rest: Color; lit: Color }[] = [];
  eachMaterial(root, (m) => {
    if (!isLight(m.name) || !("emissive" in m)) return;
    const lamp = m as MeshStandardMaterial;
    const rest = lamp.emissive.clone().multiplyScalar(lamp.emissiveIntensity);
    const lit = lamp.emissive.clone();
    if (lit.getHex() === 0) lit.set(LIGHT_COLORS[m.name]);
    lit.multiplyScalar(INTENSITY[m.name]);
    lamp.emissiveIntensity = 1;
    lamp.emissive.copy(rest);
    lamps.push({ lamp, rest, lit });
  });
  return (strength) => {
    for (const { lamp, rest, lit } of lamps)
      lamp.emissive.lerpColors(rest, lit, strength);
  };
}

/**
 * Where to draw the glow of the lamps called `name`, in world space: points
 * spread evenly over them, whatever their shape, so a long bar glows along its
 * whole length.
 */
export function glowPoints(root: Object3D, name: LightName): Vec3[] {
  const cells = new Map<string, { sum: Vector3; count: number }>();
  const v = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    const { geometry, material } = node as Partial<Mesh>;
    if (!geometry || !material || Array.isArray(material)) return;
    if (material.name !== name) return;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld);
      const key = [v.x, v.y, v.z].map((c) => Math.floor(c / CELL)).join();
      const cell = cells.get(key);
      if (cell) {
        cell.sum.add(v);
        cell.count++;
      } else cells.set(key, { sum: v.clone(), count: 1 });
    }
  });
  return [...cells.values()].map(({ sum, count }) => {
    const { x, y, z } = sum.divideScalar(count);
    return [x, y, z + LIFT * Math.sign(z)];
  });
}

/**
 * Centres of the pools of light on the floor for one end of the car: one per
 * side that has lamps, starting where the lamps are.
 */
export function beams(points: Vec3[]): { x: number; z: number }[] {
  return [-1, 1].flatMap((side) => {
    const lamps = points.filter((p) => p[0] * side > 0.1);
    if (lamps.length === 0) return [];
    const x = lamps.reduce((sum, p) => sum + p[0], 0) / lamps.length;
    const z = lamps.reduce(
      (far, p) => (Math.abs(p[2]) > Math.abs(far) ? p[2] : far),
      0,
    );
    return [{ x, z }];
  });
}
