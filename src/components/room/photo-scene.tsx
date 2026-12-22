"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
} from "three";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { GroundedSkybox } from "three/addons/objects/GroundedSkybox.js";
import {
  isPhotoScene,
  scenePhotoUrls,
  type PhotoScene,
  type RoomScene,
} from "@/lib/configurator/scenes";

/** Below the car's contact shadow (see SHADOW_Y). */
const FLOOR_Y = -0.01;
/** Far enough that the visitor's camera always stays inside. */
const RADIUS = 70;
/** The car a little brighter than the photo, as if someone lit it for the shot. */
const CAR_LIGHT = 1.5;

/**
 * How each photo sits around the car: `height` of the camera that took it
 * (metres; more makes the ground's texture larger), `turn` about the vertical
 * axis in radians, and `shift` along the floor to stand the car on the tarmac.
 */
const PLACING: Record<
  PhotoScene,
  { height: number; turn: number; shift: [number, number] }
> = {
  parking: { height: 3, turn: 2.4, shift: [0, 0] },
  sunset: { height: 3, turn: 2.35, shift: [2.9, -2.9] },
};

export type ScenePhoto = {
  scene: PhotoScene;
  light: Texture;
  backdrop: Texture;
};

async function loadScenePhoto(scene: PhotoScene): Promise<ScenePhoto> {
  const urls = scenePhotoUrls(scene);
  const [light, backdrop] = await Promise.allSettled([
    new HDRLoader().loadAsync(urls.light),
    new TextureLoader().loadAsync(urls.backdrop),
  ]);
  if (light.status === "rejected" || backdrop.status === "rejected") {
    if (light.status === "fulfilled") light.value.dispose();
    if (backdrop.status === "fulfilled") backdrop.value.dispose();
    throw light.status === "rejected"
      ? light.reason
      : (backdrop as PromiseRejectedResult).reason;
  }
  light.value.mapping = EquirectangularReflectionMapping;
  backdrop.value.colorSpace = SRGBColorSpace;
  return { scene, light: light.value, backdrop: backdrop.value };
}

/**
 * The scenery to draw now: the wanted one, or the last one drawn while a photo
 * downloads. `onSettled` gets the scenery that ends up on screen, which after
 * a failed download is still the old one.
 */
export function useScenery(
  wanted: RoomScene,
  onSettled: (shown: RoomScene) => void,
): { shown: RoomScene; photo: ScenePhoto | null } {
  const [current, setCurrent] = useState<{
    shown: RoomScene;
    photo: ScenePhoto | null;
  }>({ shown: "dark", photo: null });
  const { shown, photo } = current;

  useEffect(() => {
    if (wanted === shown) {
      onSettled(shown);
      return;
    }
    let stale = false;
    const show = (next: ScenePhoto | null) => {
      if (stale) {
        next?.light.dispose();
        next?.backdrop.dispose();
      } else setCurrent({ shown: wanted, photo: next });
    };
    if (isPhotoScene(wanted))
      loadScenePhoto(wanted).then(show, (error: unknown) => {
        if (stale) return;
        console.error("car room: scenery failed to load", error);
        onSettled(shown);
      });
    else show(null);
    return () => {
      stale = true;
    };
  }, [wanted, shown, onSettled]);

  // One photo in memory at a time: a 4096 x 2048 texture is 45 MB on the GPU.
  useEffect(
    () => () => {
      photo?.light.dispose();
      photo?.backdrop.dispose();
    },
    [photo],
  );

  return current;
}

/** A real place around the car: its light, its reflections and its ground. */
export function PhotoSurroundings({
  photo,
  sharp,
}: {
  photo: ScenePhoto;
  /** Finer texture filtering at grazing angles, for the ground. */
  sharp: boolean;
}) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const { height, turn, shift } = PLACING[photo.scene];

  const skybox = useMemo(() => {
    const box = new GroundedSkybox(photo.backdrop, height, RADIUS);
    // The photo was tone mapped when it was made.
    box.material.toneMapped = false;
    return box;
  }, [photo, height]);
  useEffect(
    () => () => {
      skybox.geometry.dispose();
      skybox.material.dispose();
    },
    [skybox],
  );

  useLayoutEffect(() => {
    /* eslint-disable react-hooks/immutability -- three objects are changed in place. */
    photo.backdrop.anisotropy = sharp ? gl.capabilities.getMaxAnisotropy() : 4;
    photo.backdrop.needsUpdate = true;
    const { environment } = scene;
    const oldTurn = scene.environmentRotation.y;
    scene.environment = photo.light;
    scene.environmentRotation.y = turn;
    scene.environmentIntensity = CAR_LIGHT;
    invalidate();
    return () => {
      scene.environment = environment;
      scene.environmentRotation.y = oldTurn;
      scene.environmentIntensity = 1;
    };
    /* eslint-enable react-hooks/immutability */
  }, [scene, gl, photo, sharp, turn, invalidate]);

  return (
    <primitive
      object={skybox}
      position={[shift[0], height + FLOOR_Y, shift[1]]}
      rotation-y={turn}
    />
  );
}
