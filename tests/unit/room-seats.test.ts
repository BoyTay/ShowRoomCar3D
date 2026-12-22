import { Group, Object3D, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { findSeats } from "@/components/three/seats";
import { seatFov, seatPose, type Seat } from "@/lib/configurator/seats";

function car(...names: string[]) {
  const scene = new Group();
  scene.position.set(1, 2, 3);
  const inner = new Group();
  scene.add(inner);
  for (const name of names) {
    const seat = new Object3D();
    seat.name = name;
    seat.position.set(0.3, 1, -0.2);
    inner.add(seat);
  }
  return { scene, inner };
}

describe("findSeats", () => {
  it("finds the eyes where the car stands, driver first", () => {
    const { scene } = car("seat_passenger", "seat_driver");
    const seats = findSeats(scene);
    expect(seats.map((s) => s.name)).toEqual(["driver", "passenger"]);
    [1.3, 3, 2.8].forEach((v, i) => expect(seats[0]!.eye[i]).toBeCloseTo(v));
    expect(seats[0]!.heading).toBeCloseTo(0);
  });

  it("turns with a model that is not built facing +z", () => {
    const { scene, inner } = car("seat_driver");
    inner.rotation.y = Math.PI / 2;
    expect(findSeats(scene)[0]!.heading).toBeCloseTo(Math.PI / 2);
  });

  it("finds none in a car without an interior", () => {
    expect(findSeats(car("body").scene)).toEqual([]);
  });
});

describe("seatPose", () => {
  it.each([0, 1, -2.5])("looks ahead from the eyes (heading %d)", (heading) => {
    const seat: Seat = { name: "driver", eye: [0.3, 1, -0.2], heading };
    const { position, target } = seatPose(seat);
    const camera = new PerspectiveCamera();
    camera.position.set(...position);
    camera.lookAt(...target);
    expect(camera.position.distanceTo(new Vector3(...seat.eye))).toBeLessThan(
      0.02,
    );
    const look = camera.getWorldDirection(new Vector3());
    expect(Math.atan2(look.x, look.z)).toBeCloseTo(heading);
    expect(look.y).toBeLessThan(0);
    expect(look.y).toBeGreaterThan(-0.3);
  });
});

describe("seatFov", () => {
  it("widens on an upright phone, within limits", () => {
    expect(seatFov(1.8)).toBe(60);
    expect(seatFov(0.7)).toBeGreaterThan(60);
    expect(seatFov(0.2)).toBe(85);
    expect(seatFov(0)).toBe(60);
    expect(seatFov(NaN)).toBe(60);
  });
});
