import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { applyColors, materialNames } from "@/components/three/materials";

function car() {
  const paint = new MeshStandardMaterial({
    name: "body_paint",
    color: "#123456",
  });
  const glass = new MeshStandardMaterial({ name: "glass", color: "#abcdef" });
  // A second instance under the same name, as GLTFLoader makes for vertex colours.
  const paintClone = paint.clone();
  const scene = new Group();
  scene.add(
    new Mesh(new BoxGeometry(), paint),
    new Mesh(new BoxGeometry(), [glass, paintClone]),
  );
  return { scene, paint, paintClone, glass };
}
const hex = (m: MeshStandardMaterial) => `#${m.color.getHexString()}`;

describe("car materials", () => {
  it("lists each material name once", () => {
    expect(materialNames(car().scene).sort()).toEqual(["body_paint", "glass"]);
  });

  it("recolours every material of that name and no other", () => {
    const c = car();
    applyColors(c.scene, { body_paint: "#b3121b" });
    expect([hex(c.paint), hex(c.paintClone), hex(c.glass)]).toEqual([
      "#b3121b",
      "#b3121b",
      "#abcdef",
    ]);
  });

  it("gives the model's own colour back for null, after several changes", () => {
    const c = car();
    applyColors(c.scene, { body_paint: "#b3121b" });
    applyColors(c.scene, { body_paint: "#0b0b0d" });
    applyColors(c.scene, { body_paint: null });
    expect(hex(c.paint)).toBe("#123456");
  });
});
