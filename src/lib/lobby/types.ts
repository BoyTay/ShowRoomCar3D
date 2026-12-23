import type { CarStatus } from "@/lib/catalog/status";
import type { SpotId } from "./spots";

export type Vec3 = [number, number, number];

/** Where a car stands in the 3D lobby, in metres. */
export type Slot = { x: number; y: number; z: number };

export type LobbyCar = {
  id: string;
  slug: string;
  brandName: string;
  modelName: string;
  year: number;
  /** Stored and computed in VND. */
  priceVnd: number;
  status: CarStatus;
  /** Built through publicAssetUrl. */
  thumbnailUrl: string | null;
  glbUrl: string | null;
  specs: {
    horsepower: number | null;
    accel0100: number | null;
    topSpeedKmh: number | null;
  };
  /** Its place in the hall, and where that is. */
  spot: SpotId;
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
