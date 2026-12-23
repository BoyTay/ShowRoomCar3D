import {
  BoxGeometry,
  CanvasTexture,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  type BufferGeometry,
  type Material,
} from "three";

/** Position, size and turn (around y) of one copy of a shape. */
export type Copy = [
  x: number,
  y: number,
  z: number,
  sx?: number,
  sy?: number,
  sz?: number,
  ry?: number,
];

/** Many copies of one shape in a single draw call. */
export function copies(
  geometry: BufferGeometry,
  material: Material,
  list: Copy[],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, list.length);
  const at = new Object3D();
  list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, ry = 0], i) => {
    at.position.set(x, y, z);
    at.scale.set(sx, sy, sz);
    at.rotation.y = ry;
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Collects boxes and draws all of one material at once: the building is a few
 * hundred of them, and one draw call each would be slow on a phone.
 */
export class Boxes {
  private lists = new Map<Material, Copy[]>();

  add(
    [w, h, d]: [number, number, number],
    [x, y, z]: [number, number, number],
    material: Material,
    ry = 0,
  ) {
    let list = this.lists.get(material);
    if (!list) this.lists.set(material, (list = []));
    list.push([x, y, z, w, h, d, ry]);
  }

  into(parent: Object3D) {
    const unit = new BoxGeometry(1, 1, 1);
    for (const [material, list] of this.lists)
      parent.add(copies(unit, material, list));
  }
}

/** A flat rectangle facing +z, turned by `rx`, `ry`. */
export function pane(
  parent: Object3D,
  [w, h]: [number, number],
  [x, y, z]: [number, number, number],
  material: Material,
  { rx = 0, ry = 0 } = {},
): Mesh {
  const mesh = new Mesh(new PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
  return mesh;
}

export function group(parent: Object3D, x = 0, y = 0, z = 0): Group {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/** A texture drawn with the 2D canvas. */
export function drawn(
  width: number,
  height: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (c) draw(c, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The same "random" numbers every time, so the photo and the scene agree. */
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
