"use client";

import { ContactShadows, useTexture } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { createContext, Suspense, useContext, useEffect, useRef } from "react";
import { Shape, SRGBColorSpace } from "three";
import type { LobbyCar } from "@/lib/lobby/types";
import { CarLabel } from "./car-label";
import { FallbackBoundary } from "./fallback-boundary";
import { progressRatio, type ModelRegistry } from "./glb-loader";
import { useLobby, useLobbyStore } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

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
const COVER_COLOR = "#343841";
const COVER_WIDTH = 1.8;
const COVER_BEVEL = 0.22;
/** A click whose pointer moved further (px) was a drag of the camera. */
const CLICK_MAX_DELTA = 6;

/** Side view of a car under a cover, nose at +x, in metres. */
const COVER_ARGS = (() => {
  const s = new Shape();
  s.moveTo(-1.95, 0);
  s.quadraticCurveTo(-2.05, 0.5, -1.7, 0.6);
  s.bezierCurveTo(-1.1, 0.66, -0.9, 0.9, -0.35, 0.9);
  s.bezierCurveTo(0.2, 0.9, 0.45, 0.52, 0.9, 0.48);
  s.quadraticCurveTo(1.8, 0.42, 1.95, 0);
  s.closePath();
  const options = {
    depth: COVER_WIDTH - 2 * COVER_BEVEL,
    bevelSize: COVER_BEVEL,
    bevelThickness: COVER_BEVEL,
    bevelSegments: 4,
    curveSegments: 16,
  };
  return [s, options] as [Shape, typeof options];
})();

/** Stands in for a car that is not loaded: a plain shape under a cover. */
function CoveredCar() {
  return (
    <mesh
      position={[COVER_WIDTH / 2 - COVER_BEVEL, PODIUM_HEIGHT + COVER_BEVEL, 0]}
      rotation-y={-Math.PI / 2}
    >
      <extrudeGeometry args={COVER_ARGS} />
      <meshStandardMaterial color={COVER_COLOR} roughness={0.75} />
    </mesh>
  );
}

/** A photo of the car standing behind the podium. */
function Billboard({ url }: { url: string }) {
  const texture = useTexture(url, (t) => {
    t.colorSpace = SRGBColorSpace;
  });
  return (
    <mesh position={[0, PODIUM_HEIGHT + BILLBOARD_H / 2 + 0.05, -1.4]}>
      <planeGeometry args={[BILLBOARD_W, BILLBOARD_H]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

/** What the podium shows before the model: the photo, else a covered car. */
function Placeholder({ url }: { url: string | null }) {
  if (!url) return <CoveredCar />;
  // A stale or broken thumbnail must not take the hall down.
  return (
    <FallbackBoundary key={url} fallback={<CoveredCar />}>
      <Suspense fallback={<CoveredCar />}>
        <Billboard url={url} />
      </Suspense>
    </FallbackBoundary>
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

/**
 * One car's place in the hall: podium, the model or its placeholder, and the
 * hover label. Pointing at any of it hovers the car; a click (not a drag)
 * selects it.
 */
export function CarSlot({ car, index }: { car: LobbyCar; index: number }) {
  const registry = useContext(RegistryContext);
  const store = useLobbyStore();
  const actions = useHallActions();
  // Whether this slot set the pointer cursor, so it can take it back.
  const pointing = useRef(false);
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

  // Leaving the hall (2D, unmount) must not leave the hand cursor behind.
  useEffect(
    () => () => {
      if (pointing.current) document.body.style.cursor = "";
    },
    [],
  );

  function onPointerOver(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    pointing.current = true;
    document.body.style.cursor = "pointer";
    store.getState().hover(car.slug);
  }

  function onPointerOut(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    pointing.current = false;
    document.body.style.cursor = "";
    const s = store.getState();
    if (s.hoveredSlug === car.slug) s.hover(null);
  }

  function onClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (e.delta < CLICK_MAX_DELTA) actions.openCar(car.slug);
  }

  return (
    <group
      position={[x, y, z]}
      rotation-y={rotY}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
      onClick={onClick}
    >
      <CarLabel car={car} />
      <group scale={scale}>
        <mesh position={[0, PODIUM_HEIGHT / 2, 0]}>
          <cylinderGeometry
            args={[PODIUM_RADIUS, PODIUM_RADIUS, PODIUM_HEIGHT, 64]}
          />
          <meshStandardMaterial
            color="#3a3d46"
            roughness={0.45}
            metalness={0.4}
          />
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
            <Placeholder url={car.thumbnailUrl} />
            <ProgressRing ratio={ratio} />
          </>
        )}
      </group>
    </group>
  );
}
