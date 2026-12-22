"use client";

import { CameraControls, ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { MathUtils } from "three";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { HallEnvironment, SHADOW_Y } from "@/components/lobby/hall-environment";
import { usePrefersReducedMotion } from "@/components/lobby/use-reduced-motion";
import { applyColors, materialNames } from "@/components/three/materials";
import { useCarModel, type LoadedCar } from "@/components/three/use-car-model";
import {
  nearestTurn,
  ROOM_FOV,
  ROOM_MAX_DISTANCE,
  ROOM_MIN_DISTANCE,
  roomViewPose,
  type RoomView,
} from "@/lib/configurator/views";
import type { LoadStatus, Quality, Vec3 } from "@/lib/lobby/types";

const MIN_POLAR = MathUtils.degToRad(8);
const MAX_POLAR = MathUtils.degToRad(88);
const SMOOTH_TIME = 0.35;
/** Auto-rotation, radians per second: a full turn in about 25 s. */
const TURN_SPEED = 0.25;
/** The first frame after an idle canvas reports a long delta: cap it. */
const MAX_DELTA = 0.1;

export type RoomLoad = { status: LoadStatus; percent: number | null };

type Props = {
  glbUrl: string;
  /** Colour per material name; null keeps the model's own. */
  colors: Record<string, string | null>;
  /** The view to hold, or null once the visitor moved the camera. */
  view: RoomView | null;
  turning: boolean;
  quality: Quality;
  onLoad: (load: RoomLoad) => void;
  /** The model is ready; `materials` says what can be recoloured. */
  onMaterials: (materials: string[]) => void;
  /** The visitor took hold of the camera. */
  onGrab: () => void;
};

function RoomCamera({
  size,
  view,
  turning,
  onGrab,
}: {
  size: Vec3 | null;
  view: RoomView | null;
  turning: boolean;
  onGrab: () => void;
}) {
  const ref = useRef<CameraControls>(null);
  const invalidate = useThree((s) => s.invalidate);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const reduced = usePrefersReducedMotion();
  const held = useRef<RoomView | null>(null);
  const framed = useRef(false);

  useEffect(() => {
    const controls = ref.current;
    const before = held.current;
    if (size) held.current = view;
    if (!controls || view === null) return;
    const pose = roomViewPose(view, size ?? [0, 0, 0], aspect);
    // Fly only when the visitor picks a view; a resize or the first framing jumps.
    const fly = size !== null && before !== view && framed.current && !reduced;
    if (size) framed.current = true;
    if (fly) {
      const [x, , z] = pose.position;
      const start = nearestTurn(controls.azimuthAngle, Math.atan2(x, z));
      void controls.rotateTo(start, controls.polarAngle, false);
    }
    void controls.setLookAt(...pose.position, ...pose.target, fly);
    invalidate();
  }, [size, view, aspect, reduced, invalidate]);

  // The canvas draws on demand: ask for the first turning frame.
  useEffect(() => {
    if (turning) invalidate();
  }, [turning, invalidate]);

  useFrame((_, delta) => {
    if (!turning || !ref.current) return;
    void ref.current.rotate(TURN_SPEED * Math.min(delta, MAX_DELTA), 0, false);
    invalidate();
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={ROOM_MIN_DISTANCE}
      maxDistance={ROOM_MAX_DISTANCE}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      smoothTime={SMOOTH_TIME}
      // The car stays in the middle: no panning.
      truckSpeed={0}
      onControlStart={onGrab}
    />
  );
}

function RoomCar({
  car,
  colors,
}: {
  car: LoadedCar;
  colors: Record<string, string | null>;
}) {
  const invalidate = useThree((s) => s.invalidate);
  // Before paint, so the car never flashes in its old colour.
  useLayoutEffect(() => {
    applyColors(car.scene, colors);
    invalidate();
  }, [car, colors, invalidate]);

  return (
    <>
      <primitive object={car.scene} />
      <ContactShadows
        frames={1}
        position-y={SHADOW_Y}
        opacity={0.9}
        scale={Math.max(6, ...car.size) * 1.5}
        blur={2.4}
        far={2}
      />
    </>
  );
}

/**
 * The drawing half of the 3D room. Loaded only through next/dynamic (ssr:
 * false), so three/R3F never reach a page's first load.
 */
export default function RoomCanvas({
  glbUrl,
  colors,
  view,
  turning,
  quality,
  onLoad,
  onMaterials,
  onGrab,
}: Props) {
  const { status, percent, loaded, fail } = useCarModel(glbUrl);

  useEffect(() => {
    onLoad({ status, percent });
  }, [status, percent, onLoad]);

  useEffect(() => {
    if (loaded) onMaterials(materialNames(loaded.scene));
  }, [loaded, onMaterials]);

  return (
    <FallbackBoundary
      fallback={null}
      onError={(error) => {
        console.error("car room: WebGL failed", error);
        fail();
      }}
    >
      <Canvas
        aria-hidden="true"
        frameloop="demand"
        dpr={quality === "high" ? [1, 2] : [1, 1.5]}
        shadows={false}
        camera={{ fov: ROOM_FOV, position: [6, 2.5, 6] }}
        style={{ position: "absolute", inset: 0 }}
      >
        <RoomCamera
          size={loaded?.size ?? null}
          view={view}
          turning={turning}
          onGrab={onGrab}
        />
        <HallEnvironment quality={quality} allRound />
        {loaded ? <RoomCar car={loaded} colors={colors} /> : null}
      </Canvas>
    </FallbackBoundary>
  );
}
