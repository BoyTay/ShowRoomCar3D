"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import {
  AdditiveBlending,
  DataTexture,
  LinearFilter,
  type Object3D,
} from "three";
import {
  beams,
  glowPoints,
  LIGHT_COLORS,
  setLights,
  type LightName,
} from "@/components/three/lights";

/**
 * Glows live on a layer of their own that only the room's camera sees: the
 * floor's reflection and the shadow pass would otherwise draw them as solids.
 */
export const GLOW_LAYER = 1;
/** On the floor, just above the car's shadow. */
const POOL_Y = 0.004;

const ENDS: Record<
  LightName,
  {
    glow: number;
    glowOpacity: number;
    pool: [number, number];
    poolOpacity: number;
  }
> = {
  light_front: {
    glow: 0.75,
    glowOpacity: 0.5,
    pool: [2.4, 4.2],
    poolOpacity: 0.5,
  },
  light_rear: {
    glow: 0.6,
    glowOpacity: 0.9,
    pool: [2, 1.8],
    poolOpacity: 0.35,
  },
};

/** A soft white disc, bright in the middle and gone at the edge. */
function softDisc(): DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
      const v = Math.max(0, 1 - r / (size / 2)) ** 2;
      data.set([255, 255, 255, Math.round(255 * v)], (y * size + x) * 4);
    }
  const texture = new DataTexture(data, size, size);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The car's lamps: lit or dark, with a glow and a pool of light on the floor. */
export function CarLights({
  scene,
  on,
  strength = 1,
}: {
  scene: Object3D;
  on: boolean;
  /** Below 1 in bright surroundings, where lamps light up little around them. */
  strength?: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera);
  const disc = useMemo(() => softDisc(), []);
  useEffect(() => () => disc.dispose(), [disc]);
  useEffect(() => camera.layers.enable(GLOW_LAYER), [camera]);

  // Before paint, so the lamps and their glow change in the same frame.
  useLayoutEffect(() => {
    setLights(scene, on);
    invalidate();
  }, [scene, on, invalidate]);

  const ends = useMemo(
    () =>
      (Object.keys(ENDS) as LightName[]).map((name) => {
        const points = glowPoints(scene, name);
        return {
          name,
          positions: new Float32Array(points.flat()),
          pools: beams(points),
        };
      }),
    [scene],
  );

  if (!on) return null;
  return ends.map(({ name, positions, pools }) => {
    const { glow, glowOpacity, pool, poolOpacity } = ENDS[name];
    const [width, length] = pool;
    if (positions.length === 0) return null;
    return (
      <group key={name}>
        <points layers={GLOW_LAYER} renderOrder={2}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[positions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            map={disc}
            color={LIGHT_COLORS[name]}
            size={glow}
            opacity={glowOpacity * strength}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </points>
        {pools.map(({ x, z }) => (
          <mesh
            key={x}
            layers={GLOW_LAYER}
            renderOrder={1}
            position={[x, POOL_Y, z + Math.sign(z) * length * 0.4]}
            rotation-x={-Math.PI / 2}
          >
            <planeGeometry args={[width, length]} />
            <meshBasicMaterial
              map={disc}
              color={LIGHT_COLORS[name]}
              opacity={poolOpacity * strength}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
    );
  });
}
