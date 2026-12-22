import type { Pose, Vec3 } from "./types";

/** Orbit limits of the single-car viewer (metres). */
export const STAGE_MIN_DISTANCE = 3;
export const STAGE_MAX_DISTANCE = 12;

/** Used when a model has no usable bounding box: a typical car. */
const FALLBACK_SIZE: Vec3 = [2, 1.2, 4.5];
/** Distance per metre of the model's longest side. */
const FRAMING = 1.4;
/** Camera direction: front three-quarter view, a little above the roof. */
const AZIMUTH = Math.PI / 4;
const ELEVATION = (18 * Math.PI) / 180;

/**
 * Where the viewer's camera starts for a model of `size` (width, height,
 * length) standing centred on the floor: aimed at its middle, far enough to
 * frame it, inside the orbit limits.
 */
export function stageCameraPose(size: Vec3): Pose {
  const usable = size.every((v) => Number.isFinite(v) && v >= 0);
  const [w, h, l] = usable && Math.max(...size) > 0 ? size : FALLBACK_SIZE;
  const distance = Math.min(
    STAGE_MAX_DISTANCE,
    Math.max(STAGE_MIN_DISTANCE, Math.max(w, h, l) * FRAMING),
  );
  const target: Vec3 = [0, h / 2, 0];
  const flat = distance * Math.cos(ELEVATION);
  return {
    target,
    position: [
      flat * Math.sin(AZIMUTH),
      target[1] + distance * Math.sin(ELEVATION),
      flat * Math.cos(AZIMUTH),
    ],
  };
}
