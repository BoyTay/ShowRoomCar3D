"use client";

import { CameraControls, ContactShadows } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { MathUtils } from "three";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { HallEnvironment, SHADOW_Y } from "@/components/lobby/hall-environment";
import {
  STAGE_MAX_DISTANCE,
  STAGE_MIN_DISTANCE,
  stageCameraPose,
} from "@/lib/lobby/stage-view";
import type { LoadStatus, Vec3 } from "@/lib/lobby/types";
import { useCarModel } from "./use-car-model";
import { releaseLater } from "./release-later";

const MIN_POLAR = MathUtils.degToRad(15);
const MAX_POLAR = MathUtils.degToRad(88);
const SMOOTH_TIME = 0.25;

type Props = {
  /** Absolute URL of the car's GLB (built with publicAssetUrl). */
  glbUrl: string;
  name: string;
  /** Reports the load, for the dialog's data-stage-load. */
  onStatusChange?: (status: LoadStatus) => void;
};

/** Orbit camera around the car, framed once its size is known. */
function StageCamera({ size }: { size: Vec3 | null }) {
  const ref = useRef<CameraControls>(null);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const controls = ref.current;
    if (!controls) return;
    const pose = stageCameraPose(size ?? [0, 0, 0]);
    // A jump: no flight, so reduced motion is respected by construction.
    void controls.setLookAt(...pose.position, ...pose.target, false);
    invalidate();
  }, [size, invalidate]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={STAGE_MIN_DISTANCE}
      maxDistance={STAGE_MAX_DISTANCE}
      minPolarAngle={MIN_POLAR}
      maxPolarAngle={MAX_POLAR}
      smoothTime={SMOOTH_TIME}
    />
  );
}

/**
 * Single-car 3D viewer: the hall's room at `low` quality, the car's GLB on the
 * floor, an orbit camera (3–12 m). Loaded only through next/dynamic (ssr:
 * false), so three/R3F never reach a page's initial bundle. Unmounting aborts
 * a download in flight and disposes the model. Mount it again (or key it on
 * the URL) to load another model.
 */
export default function CarStage({ glbUrl, name, onStatusChange }: Props) {
  const t = useTranslations("Car");
  const { status, percent, loaded, fail } = useCarModel(glbUrl);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  return (
    <div className="relative h-full w-full" data-stage-load={status}>
      <div
        role="img"
        aria-label={t("stageLabel", { name })}
        className="absolute inset-0"
      >
        <FallbackBoundary
          fallback={null}
          onError={(error) => {
            console.error("car stage: WebGL failed", error);
            fail();
          }}
        >
          <Canvas
            aria-hidden="true"
            frameloop="demand"
            dpr={[1, 1.5]}
            shadows={false}
            camera={{ fov: 40, position: [6, 2.5, 6] }}
            style={{ position: "absolute", inset: 0 }}
            onCreated={releaseLater}
          >
            <StageCamera size={loaded?.size ?? null} />
            <HallEnvironment quality="low" />
            {loaded ? (
              <>
                <primitive object={loaded.scene} />
                <ContactShadows
                  frames={1}
                  position-y={SHADOW_Y}
                  opacity={0.6}
                  scale={Math.max(6, ...loaded.size) * 1.5}
                  blur={2.4}
                  far={2}
                />
              </>
            ) : null}
          </Canvas>
        </FallbackBoundary>
      </div>
      <p
        role="status"
        className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-sm text-white"
      >
        {status === "loading"
          ? percent === null
            ? t("stageLoading")
            : t("stageProgress", { percent })
          : status === "error"
            ? t("modelError")
            : null}
      </p>
    </div>
  );
}
