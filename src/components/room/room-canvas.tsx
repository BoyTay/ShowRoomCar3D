"use client";

import { CameraControls, ContactShadows } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { MathUtils, PerspectiveCamera } from "three";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { HallEnvironment, SHADOW_Y } from "@/components/lobby/hall-environment";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";
import {
  doorsOpenSize,
  findDoors,
  setDoors,
  type Door,
} from "@/components/three/doors";
import { findSeats } from "@/components/three/seats";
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
import {
  isPhotoScene,
  SCENE_TONE,
  type RoomScene,
} from "@/lib/configurator/scenes";
import {
  LOOK_DISTANCE,
  seatFov,
  seatPose,
  type Seat,
  type SeatName,
} from "@/lib/configurator/seats";
import type { LoadStatus, Quality, Vec3 } from "@/lib/lobby/types";
import { CarLights } from "./car-lights";
import { LightStudio } from "./light-studio";
import { Opening } from "./opening";
import { PhotoSurroundings, useScenery } from "./photo-scene";
import { PhotoShutter, type Shutter } from "./photo-shutter";
import { releaseLater } from "@/components/three/release-later";

const MIN_POLAR = MathUtils.degToRad(8);
const MAX_POLAR = MathUtils.degToRad(88);
/** From a seat: from nearly straight down to nearly straight up. */
const SEAT_MIN_POLAR = MathUtils.degToRad(25);
const SEAT_MAX_POLAR = MathUtils.degToRad(155);
/** Negative: the car's inside follows the finger, as the outside does. */
const LOOK_SPEED = -0.3;
/** One press of an arrow key turns the head this far. */
const LOOK_STEP = MathUtils.degToRad(15);
/** Closest thing drawn (metres): the seats and pillars are near the eyes. */
const NEAR = 0.1;
const SEAT_NEAR = 0.03;
/** Eyes adapt to the shade in the car. Photo sceneries are not affected. */
const SEAT_EXPOSURE = 1.6;
const SMOOTH_TIME = 0.35;
/** Auto-rotation, radians per second: a full turn in about 25 s. */
const TURN_SPEED = 0.25;
/** The first frame after an idle canvas reports a long delta: cap it. */
const MAX_DELTA = 0.1;
/** Seconds a door takes to open or close. */
const DOOR_TIME = 1.3;

export type RoomLoad = { status: LoadStatus; percent: number | null };

/** What the loaded model can do. */
export type RoomModel = {
  materials: string[];
  doors: boolean;
  seats: SeatName[];
};

type Props = {
  glbUrl: string;
  /** Colour per material name; null keeps the model's own. */
  colors: Record<string, string | null>;
  /** The view to hold, or null once the visitor moved the camera. */
  view: RoomView | null;
  /** The seat to look around from, or null to stay outside. */
  seat: SeatName | null;
  turning: boolean;
  quality: Quality;
  onLoad: (load: RoomLoad) => void;
  scene: RoomScene;
  lightsOn: boolean;
  doorsOpen: boolean;
  /** The scenery now on screen; not the wanted one if that failed to load. */
  onScene: (shown: RoomScene) => void;
  /** The model is ready, and what it has. */
  onModel: (model: RoomModel) => void;
  /** The visitor took hold of the camera. */
  onGrab: () => void;
  /** Play the opening: dark room, the car's lamps, then the room's lights. */
  opening: boolean;
  onOpened: () => void;
  shutter: Ref<Shutter>;
};

function RoomCamera({
  size,
  view,
  seat,
  turning,
  onGrab,
}: {
  size: Vec3 | null;
  view: RoomView | null;
  seat: Seat | null;
  turning: boolean;
  onGrab: () => void;
}) {
  const ref = useRef<CameraControls>(null);
  const invalidate = useThree((s) => s.invalidate);
  const gl = useThree((s) => s.gl);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const reduced = usePrefersReducedMotion();
  const held = useRef<{
    view: RoomView | null;
    size: Vec3 | null;
    seat: Seat | null;
  }>({ view: null, size: null, seat: null });
  const framed = useRef(false);

  // Before the camera is placed: a wide lens inside the car, a long one outside.
  useLayoutEffect(() => {
    const camera = ref.current?.camera;
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.fov = seat ? seatFov(aspect) : ROOM_FOV;
    camera.near = seat ? SEAT_NEAR : NEAR;
    camera.updateProjectionMatrix();
    invalidate();
  }, [seat, aspect, invalidate]);

  useLayoutEffect(() => {
    if (!seat) return;
    const before = gl.toneMappingExposure;
    // eslint-disable-next-line react-hooks/immutability -- the renderer is three's, not React's.
    gl.toneMappingExposure = SEAT_EXPOSURE;
    return () => {
      gl.toneMappingExposure = before;
    };
  }, [seat, gl]);

  useEffect(() => {
    if (!seat || !ref.current) return;
    const { position, target } = seatPose(seat);
    void ref.current.setLookAt(...position, ...target, false);
    invalidate();
  }, [seat, invalidate]);

  // The arrow keys look around, except where they already do something else.
  useEffect(() => {
    if (!seat) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, select"))
        return;
      const turn = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (!turn || !ref.current) return;
      e.preventDefault();
      void ref.current.rotate(turn * LOOK_STEP, 0, !reduced);
      onGrab();
      invalidate();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seat, reduced, onGrab, invalidate]);

  useEffect(() => {
    const controls = ref.current;
    const before = held.current;
    if (size) held.current = { view, size, seat };
    if (!controls || seat || view === null) return;
    const pose = roomViewPose(view, size ?? [0, 0, 0], aspect);
    // Fly when the visitor picks a view or the doors change the car's size; a
    // window resize or the first framing jumps.
    const fly =
      size !== null &&
      // Not through the roof: getting out is a cut.
      !before.seat &&
      (before.view !== view || before.size !== size) &&
      framed.current &&
      !reduced;
    if (size) framed.current = true;
    if (fly) {
      const [x, , z] = pose.position;
      const start = nearestTurn(controls.azimuthAngle, Math.atan2(x, z));
      void controls.rotateTo(start, controls.polarAngle, false);
    }
    void controls.setLookAt(...pose.position, ...pose.target, fly);
    invalidate();
  }, [size, view, seat, aspect, reduced, invalidate]);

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
      minDistance={seat ? LOOK_DISTANCE : ROOM_MIN_DISTANCE}
      maxDistance={seat ? LOOK_DISTANCE : ROOM_MAX_DISTANCE}
      minPolarAngle={seat ? SEAT_MIN_POLAR : MIN_POLAR}
      maxPolarAngle={seat ? SEAT_MAX_POLAR : MAX_POLAR}
      azimuthRotateSpeed={seat ? LOOK_SPEED : 1}
      polarRotateSpeed={seat ? LOOK_SPEED : 1}
      smoothTime={SMOOTH_TIME}
      // The car stays in the middle: no panning.
      truckSpeed={0}
      onControlStart={onGrab}
    />
  );
}

/** Swings the doors open or closed, from wherever they are now. */
function CarDoors({
  doors,
  open,
  onMoving,
}: {
  doors: Door[];
  open: boolean;
  onMoving: (moving: boolean) => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const reduced = usePrefersReducedMotion();
  /** 0 closed, 1 open, in time rather than angle. */
  const progress = useRef(0);
  const target = open ? 1 : 0;

  useEffect(() => {
    if (progress.current === target) {
      // Asked back before the first frame.
      onMoving(false);
      return;
    }
    if (reduced) {
      progress.current = target;
      setDoors(doors, target);
      onMoving(false);
      invalidate();
      return;
    }
    onMoving(true);
    invalidate();
  }, [doors, target, reduced, invalidate, onMoving]);

  useFrame((_, delta) => {
    const now = progress.current;
    if (now === target) return;
    const step = Math.min(delta, MAX_DELTA) / DOOR_TIME;
    progress.current =
      target > now
        ? Math.min(target, now + step)
        : Math.max(target, now - step);
    setDoors(doors, MathUtils.smootherstep(progress.current, 0, 1));
    if (progress.current === target) onMoving(false);
    invalidate();
  });

  return null;
}

function RoomCar({
  car,
  doors,
  colors,
  scene,
  lightsOn,
  doorsOpen,
}: {
  car: LoadedCar;
  doors: Door[];
  colors: Record<string, string | null>;
  scene: RoomScene;
  lightsOn: boolean;
  doorsOpen: boolean;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const [moving, setMoving] = useState(false);
  // Before paint, so the car never flashes in its old colour.
  useLayoutEffect(() => {
    applyColors(car.scene, colors);
    invalidate();
  }, [car, colors, invalidate]);

  return (
    <>
      <primitive object={car.scene} />
      <CarLights
        scene={car.scene}
        on={lightsOn}
        strength={SCENE_TONE[scene] === "light" ? 0.4 : 1}
      />
      <CarDoors doors={doors} open={doorsOpen} onMoving={setMoving} />
      <ContactShadows
        // Drawn once, and again on every frame while a door moves over it.
        frames={moving ? Infinity : 1}
        position-y={SHADOW_Y}
        // Above 1 only the soft edge gets darker: a photo's ground is dark already.
        opacity={isPhotoScene(scene) ? 2 : 0.9}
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
  seat,
  turning,
  quality,
  scene,
  lightsOn,
  doorsOpen,
  onLoad,
  onModel,
  onScene,
  onGrab,
  opening,
  onOpened,
  shutter,
}: Props) {
  const { status, percent, loaded, fail } = useCarModel(glbUrl);
  const { shown, photo } = useScenery(scene, onScene);
  const { doors, openSize } = useMemo(() => {
    const found = loaded ? findDoors(loaded.scene) : [];
    return {
      doors: found,
      openSize:
        loaded && found.length > 0 ? doorsOpenSize(loaded.scene, found) : null,
    };
  }, [loaded]);
  const seats = useMemo(
    () => (loaded ? findSeats(loaded.scene) : []),
    [loaded],
  );
  const size = (doorsOpen && openSize) || (loaded?.size ?? null);

  useEffect(() => {
    onLoad({ status, percent });
  }, [status, percent, onLoad]);

  useEffect(() => {
    if (loaded)
      onModel({
        materials: materialNames(loaded.scene),
        doors: doors.length > 0,
        seats: seats.map((s) => s.name),
      });
  }, [loaded, doors, seats, onModel]);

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
        onCreated={releaseLater}
      >
        <RoomCamera
          size={size}
          view={view}
          seat={seats.find((s) => s.name === seat) ?? null}
          turning={turning}
          onGrab={onGrab}
        />
        {photo ? (
          <PhotoSurroundings photo={photo} sharp={quality === "high"} />
        ) : shown === "light" ? (
          <LightStudio />
        ) : (
          <HallEnvironment quality={quality} allRound />
        )}
        {loaded ? (
          <RoomCar
            car={loaded}
            doors={doors}
            colors={colors}
            scene={shown}
            lightsOn={lightsOn || opening}
            doorsOpen={doorsOpen}
          />
        ) : null}
        {opening ? (
          <Opening car={loaded?.scene ?? null} onEnd={onOpened} />
        ) : null}
        <PhotoShutter ref={shutter} />
      </Canvas>
    </FallbackBoundary>
  );
}
