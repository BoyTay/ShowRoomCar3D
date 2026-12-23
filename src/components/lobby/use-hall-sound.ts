"use client";

import { useEffect } from "react";
import { gate } from "@/lib/lobby/gate";
import { floorOfView } from "@/lib/lobby/view";
import { DOOR_AT } from "@/lib/lobby/walk";
import { prefersReducedMotion } from "@/lib/reduced-motion";
import { useSoundOn } from "@/lib/sound";
import { useLobby, useLobbyStore } from "./lobby-store";

/** The engine starts when the camera is nearly at the car. */
const ENGINE_DELAY = 0.7;
/** A press that already made a sound of its own gets no click as well. */
const OWN_SOUND_MS = 100;

/**
 * Plays the showroom's sounds while the 3D hall is shown and the visitor has
 * the sound on: they follow from where the visitor is and goes, so no button
 * has to know about them.
 */
export function useHallSound() {
  const on = useSoundOn();
  const flat = useLobby((s) => s.mode === "2d");
  const store = useLobbyStore();

  useEffect(() => {
    if (!on || flat) return;
    let gone = false;
    let stop = () => {};
    void import("./hall-sound").then(
      ({ createHallSound }) => {
        if (gone) return;
        const sound = createHallSound();
        let door: ReturnType<typeof setTimeout> | undefined;
        const place = () =>
          sound.place(
            gate.getState().phase === "inside" ? "inside" : "outside",
          );
        place();
        const undo = [
          gate.subscribe(({ phase }, before) => {
            if (phase === before.phase) return;
            clearTimeout(door);
            if (phase === "entering") {
              sound.whoosh();
              door = setTimeout(() => sound.play("door"), DOOR_AT * 1000);
            }
            place();
          }),
          store.subscribe(({ view, cars }, before) => {
            if (view === before.view) return;
            const at = "car" in view ? view.car : null;
            const was = "car" in before.view ? before.view.car : null;
            const car = at !== was && cars.find((c) => c.spot === at);
            if (car)
              sound.car(
                car.electric,
                prefersReducedMotion() ? 0 : ENGINE_DELAY,
              );
            else if (at === null) {
              sound.hush();
              if (floorOfView(view) !== floorOfView(before.view))
                sound.whoosh();
            }
          }),
        ];
        const onClick = (e: MouseEvent) => {
          const pressed = (e.target as Element).closest?.(
            "button, a, label, select",
          );
          if (pressed && performance.now() - sound.last() > OWN_SOUND_MS)
            sound.play("click");
        };
        document.addEventListener("click", onClick);
        stop = () => {
          clearTimeout(door);
          for (const end of undo) end();
          document.removeEventListener("click", onClick);
          sound.close();
        };
      },
      () => {
        // The file did not come: the showroom stays quiet.
      },
    );
    return () => {
      gone = true;
      stop();
    };
  }, [on, flat, store]);
}
