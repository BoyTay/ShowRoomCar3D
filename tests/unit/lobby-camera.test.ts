import { describe, expect, it } from "vitest";
import {
  carViewPose,
  lobbyBounds,
  lobbyOverviewPose,
} from "@/lib/lobby/camera";
import type { Slot } from "@/lib/lobby/types";

const slot = (p: Partial<Slot> = {}): Slot => ({
  x: 0,
  y: 0,
  z: 0,
  rotY: 0,
  scale: 1,
  ...p,
});

describe("carViewPose", () => {
  it("looks at the car from 5.5 m, 35 degrees off the nose", () => {
    const { position, target } = carViewPose(slot());
    expect(target).toEqual([0, 0.6, 0]);
    expect(position[0]).toBeCloseTo(3.155, 3);
    expect(position[1]).toBeCloseTo(1.4, 3);
    expect(position[2]).toBeCloseTo(4.505, 3);
  });

  it("rotates with rotY", () => {
    const { position } = carViewPose(slot({ rotY: Math.PI / 2 }));
    expect(position[0]).toBeCloseTo(4.505, 3);
    expect(position[1]).toBeCloseTo(1.4, 3);
    expect(position[2]).toBeCloseTo(-3.155, 3);
  });

  it("scales distance and height", () => {
    const { position, target } = carViewPose(slot({ scale: 2 }));
    expect(position[0]).toBeCloseTo(6.3093, 3);
    expect(position[1]).toBeCloseTo(2.8, 3);
    expect(position[2]).toBeCloseTo(9.0107, 3);
    expect(target[1]).toBeCloseTo(1.2, 3);
  });

  it("offsets both y values by slot.y and x/z by the slot position", () => {
    const { position, target } = carViewPose(slot({ x: 10, y: 1, z: -4 }));
    expect(target).toEqual([10, 1.6, -4]);
    expect(position[0]).toBeCloseTo(13.155, 3);
    expect(position[1]).toBeCloseTo(2.4, 3);
    expect(position[2]).toBeCloseTo(0.505, 3);
  });
});

describe("carViewPose in a frame", () => {
  const away = (p: { position: number[]; target: number[] }) =>
    Math.hypot(p.position[0]!, p.position[2]!);

  it("steps back on an upright screen so the whole car fits", () => {
    const wide = { aspect: 1.8, sheet: false, covered: 0 };
    const phone = { aspect: 0.5, sheet: false, covered: 0 };
    expect(away(carViewPose(slot(), wide))).toBeCloseTo(6.8, 3);
    expect(away(carViewPose(slot(), phone))).toBeCloseTo(12.4, 3);
  });

  it("aims lower with a sheet open, which lifts the car above it", () => {
    const frame = { aspect: 0.5, sheet: false, covered: 0 };
    const closed = carViewPose(slot(), frame).target[1];
    const open = carViewPose(slot(), { ...frame, sheet: true }).target[1];
    expect(open).toBeLessThan(closed);
  });

  it("aims to the right of the car when a panel covers the right side", () => {
    const { position, target } = carViewPose(slot(), {
      aspect: 1.8,
      sheet: false,
      covered: 0.3,
    });
    // Right of the line from the camera to the car, seen from above.
    expect(target[0] * position[2] - target[2] * position[0]).toBeGreaterThan(
      0,
    );
  });
});

describe("lobbyOverviewPose", () => {
  it("uses a default pose for an empty lobby", () => {
    expect(lobbyOverviewPose([])).toEqual({
      position: [0, 7, 14],
      target: [0, 0.6, 0],
    });
  });

  it("targets the centroid and keeps a minimum distance of 14", () => {
    const pose = lobbyOverviewPose([
      slot({ x: -2, z: 0 }),
      slot({ x: 4, z: 6 }),
    ]);
    expect(pose.target).toEqual([1, 0.6, 3]);
    expect(pose.position).toEqual([1, 7, 3 + 14]);
  });

  it("pulls back by 1.1x the span when the lobby is large", () => {
    const pose = lobbyOverviewPose([
      slot({ x: 0, z: 0 }),
      slot({ x: 40, z: 10 }),
    ]);
    expect(pose.target).toEqual([20, 0.6, 5]);
    expect(pose.position[0]).toBe(20);
    expect(pose.position[1]).toBe(7);
    expect(pose.position[2]).toBeCloseTo(5 + 44, 6);
  });

  it("uses the depth when it exceeds the width", () => {
    const pose = lobbyOverviewPose([
      slot({ x: 0, z: 0 }),
      slot({ x: 2, z: 30 }),
    ]);
    expect(pose.position[2]).toBeCloseTo(15 + 33, 6);
  });
});

describe("lobbyBounds", () => {
  it("pads the slot extents by 8 m by default and spans y 0.5..12", () => {
    expect(lobbyBounds([slot({ x: -2, z: 1 }), slot({ x: 4, z: 6 })])).toEqual({
      min: [-10, 0.5, -7],
      max: [12, 12, 14],
    });
  });

  it("accepts a custom margin", () => {
    expect(lobbyBounds([slot({ x: 1, z: 2 })], 3)).toEqual({
      min: [-2, 0.5, -1],
      max: [4, 12, 5],
    });
  });

  it("handles an empty lobby around the origin", () => {
    expect(lobbyBounds([])).toEqual({
      min: [-8, 0.5, -8],
      max: [8, 12, 8],
    });
  });
});
