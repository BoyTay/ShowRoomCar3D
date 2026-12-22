"use client";

import { createPortal, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { CubeCamera, HalfFloatType, Scene, WebGLCubeRenderTarget } from "three";

/**
 * Renders its children (light panels) once into a cube map and lights the
 * scene with it. drei's <Environment> does the same, but brings its HDR, EXR
 * and gain-map loaders along, which the hall would download for nothing.
 */
export function BakedEnvironment({
  resolution,
  children,
}: {
  resolution: number;
  children: ReactNode;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const [panels] = useState(() => new Scene());
  const target = useMemo(
    () => new WebGLCubeRenderTarget(resolution, { type: HalfFloatType }),
    [resolution],
  );

  // After the panels' own layout effects, so they are placed and aimed.
  useLayoutEffect(() => {
    new CubeCamera(0.1, 1000, target).update(gl, panels);
    const before = scene.environment;
    // eslint-disable-next-line react-hooks/immutability -- three's scene is changed in place.
    scene.environment = target.texture;
    invalidate();
    return () => {
      scene.environment = before;
      target.dispose();
    };
  }, [gl, scene, panels, target, invalidate]);

  return createPortal(children, panels);
}
