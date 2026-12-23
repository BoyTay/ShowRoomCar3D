"use client";

import { CarSlot } from "./car-slot";
import { HallEnvironment } from "./hall-environment";
import { useLobby } from "./lobby-store";

/** The hall: the room plus one slot per car. */
export function LobbyScene() {
  const cars = useLobby((s) => s.cars);
  const quality = useLobby((s) => s.quality);
  return (
    <>
      <HallEnvironment quality={quality} />
      {cars.map((car, index) => (
        <CarSlot key={car.slug} car={car} index={index} />
      ))}
    </>
  );
}
