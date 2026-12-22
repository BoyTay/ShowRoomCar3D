import { BoxGeometry, Group, Mesh, Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { doorsOpenSize, findDoors, setDoors } from "@/components/three/doors";

/** A 2 x 1 x 4 car whose left door is 1 m long, hinged at its front edge. */
function car(open: unknown = [0, -90, 0]) {
  const scene = new Group();
  const body = new Mesh(new BoxGeometry(2, 1, 4));
  body.position.y = 0.5;
  const door = new Group();
  door.name = "door_left";
  door.position.set(1, 0.5, 0.5);
  door.userData.open = open;
  const panel = new Mesh(new BoxGeometry(0.02, 0.8, 1));
  panel.position.z = -0.5;
  door.add(panel);
  scene.add(body, door);
  return { scene, door, panel };
}
const at = (o: Object3D) => o.getWorldPosition(new Vector3()).toArray();
const close = (actual: number[], expected: number[]) =>
  expected.forEach((v, i) => expect(actual[i]).toBeCloseTo(v, 5));

describe("car doors", () => {
  it("swings each door about its hinge, and back to exactly where it was", () => {
    const { scene, panel } = car();
    const doors = findDoors(scene);
    expect(doors).toHaveLength(1);
    setDoors(doors, 1);
    close(at(panel), [1.5, 0.5, 0.5]);
    setDoors(doors, 0.5);
    close(at(panel), [1 + 0.5 * Math.SQRT1_2, 0.5, 0.5 - 0.5 * Math.SQRT1_2]);
    setDoors(doors, 0);
    close(at(panel), [1, 0.5, 0]);
  });

  it("opens from the door's own resting pose", () => {
    const { scene, door, panel } = car([0, -45, 0]);
    door.rotation.y = -Math.PI / 4;
    setDoors(findDoors(scene), 1);
    close(at(panel), [1.5, 0.5, 0.5]);
  });

  it.each([[null], ["0,-60,0"], [[0, -60]], [[0, null, 0]], [[0, 0, 0]]])(
    "ignores a door whose open pose is %j",
    (open) => {
      expect(findDoors(car(open).scene)).toEqual([]);
    },
  );

  it("measures the car with its doors open, and leaves them as they were", () => {
    const { scene, panel } = car();
    const doors = findDoors(scene);
    const size = doorsOpenSize(scene, doors);
    // Symmetric about the middle: what the camera must fit.
    close(size, [4, 1, 4]);
    close(at(panel), [1, 0.5, 0]);
  });
});
