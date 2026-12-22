"use client";

import {
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from "@react-three/drei";
import type { Quality } from "@/lib/lobby/types";

const FLOOR_SIZE = 80;
const FLOOR_COLOR = "#1c1e25";
const BACKGROUND = "#0d0f14";

/**
 * The hall's room: background, fog, ceiling light panels and the floor
 * (reflective at `high`). Store-free, so the single-car viewer reuses it.
 */
export function HallEnvironment({ quality }: { quality: Quality }) {
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 18, 55]} />
      <ambientLight intensity={0.5} />
      {/* Key light from the front, where the visitor stands. No shadows. */}
      <directionalLight position={[4, 9, 10]} intensity={2} />
      <Environment resolution={256} frames={1}>
        {/* One long panel along the hall, two dimmer side panels, and a
            softbox in front so noses and flanks are not black. */}
        <Lightformer
          form="rect"
          intensity={6}
          position={[0, 8, 0]}
          rotation-x={Math.PI / 2}
          scale={[40, 2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 7, -6]}
          rotation-x={Math.PI / 2}
          scale={[40, 1, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 7, 6]}
          rotation-x={Math.PI / 2}
          scale={[40, 1, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[0, 5, 12]}
          target={[0, 0, 0]}
          scale={[30, 4, 1]}
        />
      </Environment>

      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        {quality === "high" ? (
          <MeshReflectorMaterial
            resolution={512}
            blur={[300, 100]}
            mixBlur={1}
            mixStrength={1.5}
            mirror={0.5}
            color={FLOOR_COLOR}
            roughness={0.8}
            metalness={0.5}
          />
        ) : (
          <meshStandardMaterial
            color={FLOOR_COLOR}
            roughness={0.35}
            metalness={0.6}
          />
        )}
      </mesh>
    </>
  );
}
