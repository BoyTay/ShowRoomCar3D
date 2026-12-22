import { Quaternion, Vector3, type Object3D } from "three";
import { SEAT_NAMES, type Seat } from "@/lib/configurator/seats";

/**
 * The seats of a model: empty nodes `seat_driver` and `seat_passenger`, placed
 * at a seated person's eyes and facing along their own +Z. Call it once the
 * car stands in its place: the result is in world space.
 */
export function findSeats(root: Object3D): Seat[] {
  root.updateWorldMatrix(true, true);
  return SEAT_NAMES.flatMap((name) => {
    const node = root.getObjectByName(`seat_${name}`);
    if (!node) return [];
    const ahead = new Vector3(0, 0, 1).applyQuaternion(
      node.getWorldQuaternion(new Quaternion()),
    );
    const { x, y, z } = node.getWorldPosition(new Vector3());
    return [{ name, eye: [x, y, z], heading: Math.atan2(ahead.x, ahead.z) }];
  });
}
