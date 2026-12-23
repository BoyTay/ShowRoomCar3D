import type { CarStatus } from "@/lib/catalog/status";
import type { I18nText } from "@/lib/i18n-text";
import type { SpotId } from "./spots";

export type Vec3 = [number, number, number];

/** Where a car stands in the 3D lobby, in metres. */
export type Slot = { x: number; y: number; z: number };

/** A paint on offer for a car (a config_options row). */
export type Paint = {
  id: string;
  name: I18nText | null;
  /** Added to the car's price, in VND. */
  priceDelta: number;
  /** "#RRGGBB", or null for the model's own colour. */
  hex: string | null;
  /** Name of the model's material it colours. */
  materialKey: string;
  isDefault: boolean;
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
  /** Built through publicAssetUrl. */
  thumbnailUrl: string | null;
  glbUrl: string | null;
  specs: {
    horsepower: number | null;
    accel0100: number | null;
    topSpeedKmh: number | null;
  };
  /** Has no engine to hear. */
  electric: boolean;
  paints: Paint[];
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
  /** Names of the loaded model's materials. */
  materials?: string[];
};
