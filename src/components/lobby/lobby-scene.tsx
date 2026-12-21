"use client";

import type { Quality } from "@/lib/lobby/types";
import { CarSlot, RegistryContext } from "./car-slot";
import { HallEnvironment } from "./hall-environment";
import { useLobby } from "./lobby-store";
import { useCarLoader } from "./use-car-loader";

/**
 * The hall: the room plus one slot per car. `quality` overrides the store's
 * (which the adaptive-quality loop drives) when given.
 */
export function LobbyScene({ quality }: { quality?: Quality } = {}) {
  const cars = useLobby((s) => s.cars);
  const storeQuality = useLobby((s) => s.quality);
  const registry = useCarLoader();

  return (
    <RegistryContext.Provider value={registry}>
      <HallEnvironment quality={quality ?? storeQuality} />
      {cars.map((car, index) => (
        <CarSlot key={car.slug} car={car} index={index} />
      ))}
    </RegistryContext.Provider>
  );
}
