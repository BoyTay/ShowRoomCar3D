import { Box3, Euler, MathUtils, Quaternion, type Object3D } from "three";
import type { Vec3 } from "@/lib/lobby/types";

export type Door = { node: Object3D; closed: Quaternion; open: Quaternion };

/**
 * The doors of a model: nodes named `door_*`, with their origin on the hinge
 * and a custom property `open` (degrees about x, y and z when fully open).
 * One without a usable `open` is left alone. Call it while they are closed.
 */
export function findDoors(root: Object3D): Door[] {
  const doors: Door[] = [];
  root.traverse((node) => {
    if (!node.name.startsWith("door_")) return;
    const angles: unknown = node.userData.open;
    if (
      !Array.isArray(angles) ||
      angles.length !== 3 ||
      !angles.every((v) => typeof v === "number" && Number.isFinite(v)) ||
      angles.every((v) => v === 0)
    )
      return;
    const [x, y, z] = (angles as Vec3).map(MathUtils.degToRad);
    const closed = node.quaternion.clone();
    const turn = new Quaternion().setFromEuler(new Euler(x, y, z));
    doors.push({ node, closed, open: closed.clone().multiply(turn) });
  });
  return doors;
}

/** Sets how far the doors stand open: 0 closed, 1 fully open. */
export function setDoors(doors: Door[], amount: number): void {
  for (const { node, closed, open } of doors)
    node.quaternion.slerpQuaternions(closed, open, amount);
}

/**
 * Size (w, h, l) of a box centred on the car, standing on the floor, that
 * holds it with its doors open. Leaves the doors closed.
 */
export function doorsOpenSize(root: Object3D, doors: Door[]): Vec3 {
  setDoors(doors, 1);
  const { min, max } = new Box3().setFromObject(root);
  setDoors(doors, 0);
  root.updateMatrixWorld(true);
  return [2 * Math.max(max.x, -min.x), max.y, 2 * Math.max(max.z, -min.z)];
}
