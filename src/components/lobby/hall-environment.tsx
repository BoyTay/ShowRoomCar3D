"use client";

import { Lightformer, MeshReflectorMaterial } from "@react-three/drei";
import { BakedEnvironment } from "@/components/three/baked-environment";
import type { Quality } from "@/lib/lobby/types";

const FLOOR_SIZE = 80;
const FLOOR_COLOR = "#1c1e25";
/** Darker under a single car: matt, it catches more light, and headlights must show on it. */
const ROOM_FLOOR_COLOR = "#0f1115";
const BACKGROUND = "#0d0f14";

/**
 * Height for a car's <ContactShadows>, between the cars (y = 0) and the floor.
 * Not above 0: drei blurs the shadow on a plane at the world origin, which its
 * camera, looking up from the shadow's height, must have in front of it. Any
 * higher and the shadow comes out empty.
 */
export const SHADOW_Y = -0.004;
const FLOOR_Y = -0.01;

/**
 * The hall's room: background, fog, ceiling light panels and the floor
 * (reflective at `high`, but matt under a single car). Store-free, so the single-car viewer reuses it.
 */
export function HallEnvironment({
  quality,
  allRound = false,
}: {
  quality: Quality;
  /** Also light the sides and the back, for a car seen from every angle. */
  allRound?: boolean;
}) {
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 18, 55]} />
      <ambientLight intensity={0.5} />
      {/* Key light from the front, where the visitor stands. No shadows. */}
      <directionalLight position={[4, 9, 10]} intensity={2} />
      {allRound ? (
        <directionalLight position={[-5, 7, -10]} intensity={1.5} />
      ) : null}
      <BakedEnvironment resolution={256}>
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
        {allRound ? (
          <>
            <Lightformer
              form="rect"
              intensity={2}
              position={[0, 4, -12]}
              target={[0, 0, 0]}
              scale={[24, 4, 1]}
            />
            <Lightformer
              form="rect"
              intensity={2}
              position={[13, 4, 0]}
              target={[0, 0, 0]}
              scale={[20, 3, 1]}
            />
            <Lightformer
              form="rect"
              intensity={2}
              position={[-13, 4, 0]}
              target={[0, 0, 0]}
              scale={[20, 3, 1]}
            />
          </>
        ) : null}
      </BakedEnvironment>

      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y}>
        <planeGeometry args={[FLOOR_SIZE, FLOOR_SIZE]} />
        {quality === "high" && !allRound ? (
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
            color={allRound ? ROOM_FLOOR_COLOR : FLOOR_COLOR}
            // Matt when lit all round, or the softboxes glare on the floor.
            roughness={allRound ? 0.9 : 0.35}
            metalness={allRound ? 0 : 0.6}
          />
        )}
      </mesh>
    </>
  );
}
