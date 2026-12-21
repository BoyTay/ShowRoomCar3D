"use client";

import {
  Environment,
  Lightformer,
  MeshReflectorMaterial,
} from "@react-three/drei";
import { CarSlot, RegistryContext } from "./car-slot";
import { useLobby } from "./lobby-store";
import { useCarLoader } from "./use-car-loader";

const FLOOR_SIZE = 80;
const FLOOR_COLOR = "#0b0b0e";
const BACKGROUND = "#050507";

/** The hall: reflective floor, ceiling light panels, fog, and one slot per car. */
export function LobbyScene() {
  const cars = useLobby((s) => s.cars);
  const quality = useLobby((s) => s.quality);
  const registry = useCarLoader();

  return (
    <RegistryContext.Provider value={registry}>
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, 18, 55]} />
      <ambientLight intensity={0.15} />
      <Environment resolution={256} frames={1}>
        {/* One long panel along the hall, two dimmer side panels. */}
        <Lightformer
          form="rect"
          intensity={3}
          position={[0, 8, 0]}
          rotation-x={Math.PI / 2}
          scale={[40, 2, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[0, 7, -6]}
          rotation-x={Math.PI / 2}
          scale={[40, 1, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[0, 7, 6]}
          rotation-x={Math.PI / 2}
          scale={[40, 1, 1]}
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

      {cars.map((car, index) => (
        <CarSlot key={car.slug} car={car} index={index} />
      ))}
    </RegistryContext.Provider>
  );
}
