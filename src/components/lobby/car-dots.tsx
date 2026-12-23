"use client";

import type { Ref } from "react";
import { hideLabel, showLabel } from "./car-label";
import { useLobby, useLobbyStore } from "./lobby-store";
import { useHallActions } from "./use-hall-actions";

/**
 * A point of light over every car: a click or a tap goes to it. The scene
 * places them each frame and hides those out of sight. For fingers and the
 * mouse only; keyboards and screen readers have the list of cars.
 */
export function CarDots({ ref }: { ref: Ref<HTMLDivElement> }) {
  const store = useLobbyStore();
  const cars = useLobby((s) => s.cars);
  const actions = useHallActions();
  return (
    <div ref={ref} aria-hidden="true">
      {cars.map(({ slug }) => (
        <button
          key={slug}
          type="button"
          hidden
          tabIndex={-1}
          data-car={slug}
          className="hall-dot"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") showLabel(store, slug);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") hideLabel(store, slug);
          }}
          onClick={() => actions.openCar(slug)}
        />
      ))}
    </div>
  );
}
