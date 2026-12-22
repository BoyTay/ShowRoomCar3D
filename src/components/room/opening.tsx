"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import {
  Color,
  MathUtils,
  type Light,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import { LIGHT_COLORS } from "@/components/three/lights";
import { openingLevels } from "@/lib/configurator/opening";
import { GLOW_LAYER } from "./car-lights";

/** The first frame after an idle canvas reports a long delta: cap it. */
const MAX_DELTA = 0.1;

type Dimmer = (level: number) => void;

/** Scales a number of a three object from its present value; 1 restores it. */
function dimmer<K extends string>(target: Record<K, number>, key: K): Dimmer {
  const full = target[key];
  return (level) => {
    target[key] = full * level;
  };
}

function colorDimmer(color: Color): Dimmer {
  const full = color.clone();
  return (level) => color.copy(full).multiplyScalar(level);
}

/**
 * The opening: a dark room, the car's lamps come on, then the room's lights.
 * Mount it after the scenery and the car's lamps, which it dims from the
 * outside; unmounting puts everything back.
 */
export function Opening({
  car,
  onEnd,
}: {
  /** The room stays dark until the car is there. */
  car: Object3D | null;
  onEnd: () => void;
}) {
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const time = useRef(0);
  const dim = useRef<(levels: { lamps: number; room: number }) => void>(
    () => {},
  );

  useLayoutEffect(() => {
    const room: Dimmer[] = [dimmer(scene, "environmentIntensity")];
    const lamps: Dimmer[] = [];
    if (scene.background instanceof Color)
      room.push(colorDimmer(scene.background));
    if (scene.fog) room.push(colorDimmer(scene.fog.color));
    const seen = new Set<Material>();
    scene.traverse((node) => {
      if ((node as Light).isLight)
        room.push(dimmer(node as Light, "intensity"));
      const { material } = node as Partial<Mesh>;
      for (const m of material ? [material].flat() : []) {
        if (seen.has(m)) continue;
        seen.add(m);
        if (node.layers.isEnabled(GLOW_LAYER)) lamps.push(dimmer(m, "opacity"));
        else if (m.name in LIGHT_COLORS && "emissiveIntensity" in m)
          lamps.push(dimmer(m as MeshStandardMaterial, "emissiveIntensity"));
      }
    });
    dim.current = (levels) => {
      for (const set of room) set(levels.room);
      for (const set of lamps) set(levels.lamps);
      invalidate();
    };
    time.current = 0;
    dim.current(openingLevels(0));
    return () => dim.current({ lamps: 1, room: 1 });
  }, [scene, car, invalidate]);

  useFrame((_, delta) => {
    if (!car) return;
    time.current += MathUtils.clamp(delta, 0, MAX_DELTA);
    const levels = openingLevels(time.current);
    dim.current(levels);
    if (levels.done) onEnd();
  });

  return null;
}
