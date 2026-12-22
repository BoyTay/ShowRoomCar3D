"use client";

import { Environment, Lightformer } from "@react-three/drei";

const BACKGROUND = "#d5d8dc";
/** Lit from above, this comes out close to the background it fades into. */
const FLOOR_COLOR = "#8d9094";
/** Below the car's contact shadow (see SHADOW_Y). */
const FLOOR_Y = -0.01;

/** A white photo studio: one big softbox overhead, dark cards for the edges. */
export function LightStudio() {
  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 10, 32]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 9, 10]} intensity={1.4} />
      <directionalLight position={[-5, 7, -10]} intensity={1} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#9a9da2"]} />
        <Lightformer
          form="rect"
          intensity={4}
          position={[0, 8, 0]}
          rotation-x={Math.PI / 2}
          scale={[14, 10, 1]}
        />
        {/* Without something dark to mirror, a white car has no outline. */}
        {[-1, 1].map((side) => (
          <Lightformer
            key={side}
            form="rect"
            color="#202226"
            intensity={1}
            position={[side * 12, 1, 0]}
            target={[0, 1, 0]}
            scale={[30, 1.6, 1]}
          />
        ))}
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y}>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color={FLOOR_COLOR} roughness={0.95} />
      </mesh>
    </>
  );
}
