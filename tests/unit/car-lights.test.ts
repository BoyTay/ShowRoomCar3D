import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from "three";
import { describe, expect, it } from "vitest";
import { applyColors } from "@/components/three/materials";
import {
  beams,
  glowPoints,
  hasLights,
  lampFader,
  setLights,
} from "@/components/three/lights";

function car() {
  const front = new MeshStandardMaterial({ name: "light_front" });
  const rear = new MeshStandardMaterial({
    name: "light_rear",
    emissive: "#ff2200",
    emissiveIntensity: 0.5,
  });
  const paint = new MeshStandardMaterial({ name: "body_paint" });
  const scene = new Group();
  const lamp = (x: number, z: number, m: MeshStandardMaterial) => {
    const mesh = new Mesh(new BoxGeometry(0.2, 0.05, 0.02), m);
    mesh.position.set(x, 0.7, z);
    scene.add(mesh);
  };
  lamp(0.7, 2, front);
  lamp(-0.7, 2, front);
  lamp(0.6, -2, rear);
  lamp(-0.6, -2, rear);
  scene.add(new Mesh(new BoxGeometry(2, 1, 4), paint));
  return { scene, front, rear, paint };
}

describe("car lights", () => {
  it("knows whether a model has any", () => {
    expect(hasLights(["body_paint", "light_rear"])).toBe(true);
    expect(hasLights(["body_paint", "headlight"])).toBe(false);
  });

  it("switches the lamps on and off, and touches nothing else", () => {
    const { scene, front, rear, paint } = car();
    setLights(scene, true);
    expect(front.emissive.getHex()).not.toBe(0);
    // A lamp with a glow of its own keeps that colour.
    expect(rear.emissive.getHexString()).toBe("ff2200");
    expect(rear.emissiveIntensity).toBeGreaterThan(0.5);
    expect(paint.emissive.getHex()).toBe(0);
    setLights(scene, false);
    expect([front.emissive.getHex(), rear.emissive.getHex()]).toEqual([0, 0]);
    setLights(scene, true);
    expect(rear.emissive.getHexString()).toBe("ff2200");
  });

  it("fades from the model's own glow to lit and back", () => {
    const { scene, front, rear, paint } = car();
    const own = rear.emissive.clone().multiplyScalar(0.5);
    const fade = lampFader(scene);
    expect(rear.emissive.r).toBeCloseTo(own.r);
    fade(1);
    expect(front.emissive.r).toBeGreaterThan(1);
    expect(rear.emissive.r).toBeGreaterThan(own.r);
    expect(paint.emissive.getHex()).toBe(0);
    fade(0);
    expect(rear.emissive.r).toBeCloseTo(own.r);
    expect(front.emissive.getHex()).toBe(0);
  });

  it("is independent of the paint", () => {
    const { scene, front } = car();
    setLights(scene, true);
    applyColors(scene, { body_paint: "#00ff00" });
    expect(front.emissive.getHex()).not.toBe(0);
  });

  it("skips a lamp material that cannot glow", () => {
    const scene = new Group();
    scene.add(
      new Mesh(
        new BoxGeometry(),
        new MeshBasicMaterial({ name: "light_front" }),
      ),
    );
    expect(() => setLights(scene, true)).not.toThrow();
  });

  it("spreads the glow over the lamps, just outside them", () => {
    const { scene } = car();
    const front = glowPoints(scene, "light_front");
    expect(front.length).toBeGreaterThanOrEqual(2);
    expect(front.some((p) => p[0] > 0.5)).toBe(true);
    expect(front.some((p) => p[0] < -0.5)).toBe(true);
    for (const p of front) expect(p[2]).toBeGreaterThan(2);
    for (const p of glowPoints(scene, "light_rear"))
      expect(p[2]).toBeLessThan(-2);
    expect(glowPoints(new Group(), "light_front")).toEqual([]);
  });

  it("lays one pool of light on the floor per side, beyond each end", () => {
    const { scene } = car();
    const pools = beams(glowPoints(scene, "light_front"));
    expect(pools).toHaveLength(2);
    expect(pools.map((b) => Math.sign(b.x)).sort()).toEqual([-1, 1]);
    for (const b of pools) expect(b.z).toBeGreaterThan(2);
    expect(beams([])).toEqual([]);
  });
});
