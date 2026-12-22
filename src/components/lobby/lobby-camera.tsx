"use client";

import { CameraControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Box3, MathUtils, Vector3 } from "three";
import {
  carViewPose,
  lobbyBounds,
  lobbyOverviewPose,
} from "@/lib/lobby/camera";
import type { Pose } from "@/lib/lobby/types";
import { useLobby, useLobbyStore, type CameraRig } from "./lobby-store";
import { carFrame } from "./use-hall-actions";

const MIN_DISTANCE = 3;
const MAX_DISTANCE = 25;
/** Room past the overview distance, so dolly-out still reaches it. */
const OVERVIEW_MARGIN = 2;
const MIN_POLAR = MathUtils.degToRad(20);
const MAX_POLAR = MathUtils.degToRad(85);
/** camera-controls damping; a flight settles in about a second. */
const SMOOTH_TIME = 0.35;

function poseDistance(pose: Pose): number {
  const [px, py, pz] = pose.position;
  const [tx, ty, tz] = pose.target;
  return Math.hypot(px - tx, py - ty, pz - tz);
}

/**
 * The lobby's camera rig: drei CameraControls (the default controls, whose
 * `rest` event drives the car loader) limited to the hall, starting at the
 * overview (or at the open car). Registers flyTo/dolly in the store for the
 * DOM controls.
 */
export function LobbyCamera() {
  const store = useLobbyStore();
  const cars = useLobby((s) => s.cars);
  const ref = useRef<CameraControls>(null);
  // frameloop="demand": a jump starts no transition, so nothing else asks for a frame.
  const invalidate = useThree((s) => s.invalidate);

  const { overview, boundary, maxDistance } = useMemo(() => {
    const slots = cars.map((c) => c.slot);
    const pose = lobbyOverviewPose(slots);
    const { min, max } = lobbyBounds(slots);
    return {
      overview: pose,
      boundary: new Box3(new Vector3(...min), new Vector3(...max)),
      // The spec's 25 m, unless the overview itself sits further out.
      maxDistance: Math.max(MAX_DISTANCE, poseDistance(pose) + OVERVIEW_MARGIN),
    };
  }, [cars]);

  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;
    controls.setBoundary(boundary);
    // A car already open (restored from history on the way back from its
    // detail page) starts the camera at that car instead of the overview.
    const { selectedSlug } = store.getState();
    const open = cars.find((c) => c.slug === selectedSlug);
    const pose = open ? carViewPose(open.slot, carFrame(true)) : overview;
    void controls.setLookAt(...pose.position, ...pose.target, false);
    invalidate();
  }, [boundary, overview, invalidate, store, cars]);

  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;
    const { setCameraMoving } = store.getState();
    let flight = 0;
    const rig: CameraRig = {
      flyTo(pose, smooth) {
        const id = ++flight;
        if (smooth) setCameraMoving(true);
        void controls
          .setLookAt(...pose.position, ...pose.target, smooth)
          .then(() => {
            // A newer flight owns the flag now.
            if (id === flight) setCameraMoving(false);
          });
        if (!smooth) setCameraMoving(false);
        invalidate();
      },
      dolly(distance, smooth) {
        void controls.dolly(distance, smooth);
        invalidate();
      },
    };
    store.getState().setCamera(rig);
    return () => {
      flight++;
      const s = store.getState();
      if (s.camera === rig) s.setCamera(null);
      s.setCameraMoving(false);
    };
  }, [store, invalidate]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={MIN_DISTANCE}
      maxDistance={maxDistance}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      smoothTime={SMOOTH_TIME}
    />
  );
}
