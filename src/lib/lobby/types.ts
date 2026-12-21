import type { CarStatus } from "@/lib/catalog/status";

export type Vec3 = [number, number, number];

/** Where a car stands in the 3D lobby (metres; rotY in radians). */
export type Slot = {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
};

export type LobbyCar = {
  id: string;
  slug: string;
  brandName: string;
  modelName: string;
  year: number;
  /** Stored and computed in VND. */
  priceVnd: number;
  status: CarStatus;
  /** Absolute URLs, built through publicAssetUrl. */
  thumbnailUrl: string | null;
  glbUrl: string | null;
  specs: {
    horsepower: number | null;
    accel0100: number | null;
    topSpeedKmh: number | null;
  };
  slot: Slot;
};

export type Pose = { position: Vec3; target: Vec3 };
export type Mode = "3d" | "2d";
export type Quality = "high" | "low";
export type LoadStatus = "idle" | "loading" | "ready" | "error";
export type LoadState = {
  status: LoadStatus;
  loaded: number;
  total: number | null;
  auto: boolean;
};
