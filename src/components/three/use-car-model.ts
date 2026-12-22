"use client";

import { useEffect, useState } from "react";
import { Box3, Vector3, type Object3D } from "three";
import {
  disposeObject,
  loadGlb,
  progressRatio,
} from "@/components/lobby/glb-loader";
import type { LoadStatus, Vec3 } from "@/lib/lobby/types";

export type LoadedCar = {
  scene: Object3D;
  /** Width, height, length in metres. */
  size: Vec3;
};

/** Stands the model centred on the floor; returns its size (w, h, l). */
function placeOnFloor(scene: Object3D): Vec3 {
  const box = new Box3().setFromObject(scene);
  if (box.isEmpty()) return [0, 0, 0];
  const center = box.getCenter(new Vector3());
  scene.position.set(-center.x, -box.min.y, -center.z);
  const size = box.getSize(new Vector3());
  return [size.x, size.y, size.z];
}

/**
 * Downloads one car's GLB for a single-car viewer. Unmounting aborts a
 * download in flight and disposes the model; mount the caller again to retry
 * or to load another model.
 */
export function useCarModel(glbUrl: string): {
  status: LoadStatus;
  /** Whole percent downloaded; null while the total is unknown. */
  percent: number | null;
  loaded: LoadedCar | null;
  /** For failures outside the download, e.g. no WebGL context. */
  fail: () => void;
} {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [ratio, setRatio] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<LoadedCar | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let scene: Object3D | null = null;
    loadGlb(glbUrl, {
      signal: controller.signal,
      onProgress: (bytes, total) => setRatio(progressRatio(bytes, total)),
    }).then(
      (result) => {
        if (controller.signal.aborted) {
          disposeObject(result.scene);
          return;
        }
        scene = result.scene;
        setLoaded({ scene, size: placeOnFloor(scene) });
        setStatus("ready");
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("car model: GLB failed to load", error);
        setStatus("error");
      },
    );
    return () => {
      controller.abort();
      if (scene) disposeObject(scene);
    };
  }, [glbUrl]);

  return {
    status,
    percent: ratio === null ? null : Math.round(ratio * 100),
    loaded,
    fail: () => setStatus("error"),
  };
}
