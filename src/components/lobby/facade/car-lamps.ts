import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  type Object3D,
  type Texture,
} from "three";
import {
  beams,
  glowPoints,
  lampFader,
  LIGHT_COLORS,
  type LightName,
} from "@/components/three/lights";
import { drawn } from "./kit";

/** Above the patch of shadow under the car. */
const POOL_Y = 0.06;

/** Size and strength of the glow, and of the light it throws on the floor. */
const ENDS: Record<
  LightName,
  { glow: number; opacity: number; pool: [number, number]; poolOpacity: number }
> = {
  light_front: { glow: 0.75, opacity: 0.5, pool: [2.4, 4.2], poolOpacity: 0.5 },
  light_rear: { glow: 0.6, opacity: 0.8, pool: [2, 1.8], poolOpacity: 0.3 },
};

/** A soft white disc for the glows of all cars. */
export const softDisc = (): Texture =>
  drawn(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.35, "rgba(255,255,255,.42)");
    g.addColorStop(0.7, "rgba(255,255,255,.09)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

export type CarLamps = {
  /** Glow and light on the floor; stands where the model stands. */
  group: Group;
  /** 0 as the model came, 1 lit. */
  set(strength: number): void;
  dispose(): void;
};

/**
 * The lamps of one car. Call it before the model is put on its place: the
 * lamps are looked for in the model's own metres.
 */
export function createCarLamps(
  model: Object3D,
  disc: Texture,
  layer: number,
): CarLamps {
  const group = new Group();
  const parts: {
    material: MeshBasicMaterial | PointsMaterial;
    full: number;
  }[] = [];
  const fade = lampFader(model);
  const look = (name: LightName) => ({
    map: disc,
    color: LIGHT_COLORS[name],
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  for (const name of Object.keys(ENDS) as LightName[]) {
    const { glow, opacity, pool, poolOpacity } = ENDS[name];
    const points = glowPoints(model, name);
    if (points.length === 0) continue;
    const halo = new PointsMaterial({ ...look(name), size: glow });
    group.add(
      new Points(
        new BufferGeometry().setAttribute(
          "position",
          new Float32BufferAttribute(points.flat(), 3),
        ),
        halo,
      ),
    );
    parts.push({ material: halo, full: opacity });
    const light = new MeshBasicMaterial(look(name));
    parts.push({ material: light, full: poolOpacity });
    const [width, length] = pool;
    for (const { x, z } of beams(points)) {
      const spill = new Mesh(new PlaneGeometry(width, length), light);
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(x, POOL_Y, z + Math.sign(z) * length * 0.4);
      group.add(spill);
    }
  }
  group.traverse((node) => node.layers.set(layer));

  function set(strength: number) {
    fade(strength);
    group.visible = strength > 0;
    for (const { material, full } of parts) material.opacity = strength * full;
  }
  set(0);
  return {
    group,
    set,
    dispose() {
      fade(0);
      group.removeFromParent();
      group.traverse((node) => (node as Partial<Mesh>).geometry?.dispose());
      for (const { material } of parts) material.dispose();
    },
  };
}
