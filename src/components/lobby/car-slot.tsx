"use client";

import { ContactShadows, useTexture } from "@react-three/drei";
import { createContext, Suspense, useContext } from "react";
import { DoubleSide, SRGBColorSpace } from "three";
import type { LobbyCar } from "@/lib/lobby/types";
import { FallbackBoundary } from "./fallback-boundary";
import { progressRatio, type ModelRegistry } from "./glb-loader";
import { useLobby } from "./lobby-store";

/** The registry useCarLoader fills; provided by LobbyScene. */
export const RegistryContext = createContext<ModelRegistry | null>(null);

const PODIUM_RADIUS = 2.6;
const PODIUM_HEIGHT = 0.12;
const RIM_COLOR = "#d8c7a0";
const RIM_ERROR_COLOR = "#7a1018";
const RIM_INTENSITY = 0.4;
const RIM_ACTIVE_INTENSITY = 1.6;
const BILLBOARD_W = 4;
const BILLBOARD_H = 2.5;
const BILLBOARD_GREY = "#3a3d44";

function BillboardImage({ url }: { url: string }) {
  const texture = useTexture(url, (t) => {
    t.colorSpace = SRGBColorSpace;
  });
  return <meshBasicMaterial map={texture} toneMapped={false} />;
}

/** A photo of the car (grey plate without one) standing behind the podium. */
function Billboard({ url }: { url: string | null }) {
  const grey = <meshBasicMaterial color={BILLBOARD_GREY} side={DoubleSide} />;
  return (
    <mesh position={[0, PODIUM_HEIGHT + BILLBOARD_H / 2 + 0.05, -1.4]}>
      <planeGeometry args={[BILLBOARD_W, BILLBOARD_H]} />
      {url ? (
        // A stale or broken thumbnail must not take the hall down: the grey
        // plate stands in for this one billboard only.
        <FallbackBoundary key={url} fallback={grey}>
          <Suspense fallback={grey}>
            <BillboardImage url={url} />
          </Suspense>
        </FallbackBoundary>
      ) : (
        grey
      )}
    </mesh>
  );
}

/** Thin ring on the podium filling clockwise with the download. */
function ProgressRing({ ratio }: { ratio: number }) {
  if (ratio <= 0) return null;
  return (
    <mesh position={[0, PODIUM_HEIGHT + 0.01, 0]} rotation-x={-Math.PI / 2}>
      <ringGeometry
        args={[
          PODIUM_RADIUS * 0.82,
          PODIUM_RADIUS * 0.86,
          64,
          1,
          Math.PI / 2,
          -ratio * Math.PI * 2,
        ]}
      />
      <meshBasicMaterial color={RIM_COLOR} toneMapped={false} />
    </mesh>
  );
}

/** One car's place in the hall: podium, and the model or its billboard. */
export function CarSlot({ car, index }: { car: LobbyCar; index: number }) {
  const registry = useContext(RegistryContext);
  const load = useLobby((s) => s.load[car.slug]);
  const active = useLobby(
    (s) =>
      s.hoveredSlug === car.slug ||
      s.selectedSlug === car.slug ||
      s.focusedIndex === index,
  );
  const status = load?.status ?? "idle";
  const model = status === "ready" ? registry?.get(car.slug) : undefined;
  const ratio =
    status === "loading" ? (progressRatio(load!.loaded, load!.total) ?? 0) : 0;
  const { x, y, z, rotY, scale } = car.slot;

  return (
    <group position={[x, y, z]} rotation-y={rotY} scale={scale}>
      <mesh position={[0, PODIUM_HEIGHT / 2, 0]}>
        <cylinderGeometry
          args={[PODIUM_RADIUS, PODIUM_RADIUS, PODIUM_HEIGHT, 64]}
        />
        <meshStandardMaterial color="#121216" roughness={0.4} metalness={0.7} />
      </mesh>
      <mesh position={[0, PODIUM_HEIGHT / 2, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[PODIUM_RADIUS, 0.025, 8, 96]} />
        <meshStandardMaterial
          color={status === "error" ? RIM_ERROR_COLOR : RIM_COLOR}
          emissive={status === "error" ? RIM_ERROR_COLOR : RIM_COLOR}
          emissiveIntensity={active ? RIM_ACTIVE_INTENSITY : RIM_INTENSITY}
          toneMapped={false}
        />
      </mesh>
      {model ? (
        <>
          <primitive object={model} position-y={PODIUM_HEIGHT} />
          <ContactShadows
            key={`shadow-${status}`}
            frames={1}
            position-y={PODIUM_HEIGHT + 0.005}
            opacity={0.6}
            scale={6}
            blur={2.4}
            far={2}
          />
        </>
      ) : (
        <>
          <Billboard url={car.thumbnailUrl} />
          <ProgressRing ratio={ratio} />
        </>
      )}
    </group>
  );
}
