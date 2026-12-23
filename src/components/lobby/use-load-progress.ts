"use client";

import { useEffect } from "react";
import { useStore } from "zustand";
import { gate } from "@/lib/lobby/gate";
import { sceneProgress } from "@/lib/lobby/progress";
import { useLobby } from "./lobby-store";

/** Tells the hero how much of the building and its first cars has arrived. */
export function useLoadProgress() {
  const drawn = useStore(gate, (s) => s.drawn);
  const progress = useLobby((s) =>
    sceneProgress(drawn, s.cars, s.load, s.quality),
  );
  useEffect(() => gate.getState().setProgress(progress), [progress]);
}
