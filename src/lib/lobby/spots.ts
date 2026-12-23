import type { Slot } from "./types";

/** The upper floor's height, in metres. */
export const UPPER = 4.8;

export type Floor = 1 | 2;

type Place = {
  /** Metres; the glass front is at z = 0 and the hall lies towards -z. */
  x: number;
  y: number;
  z: number;
  /** Turns the car, in radians. */
  r: number;
};

/**
 * The hall's places for cars, the most visible from outside first. The same
 * names are in the database (showroom_slots.spot): T on the ground floor, L on
 * the upper one.
 */
const PLACES = {
  /** The turntable. */
  T1: { x: 0, y: 0.16, z: -13.5, r: 0.5 },
  // On plinths right behind the glass.
  T4: { x: -10.6, y: 0.3, z: -3.7, r: 0.62 },
  T5: { x: 10.6, y: 0.3, z: -3.7, r: -0.62 },
  // Upper floor, near the glass.
  L4: { x: -11.2, y: UPPER, z: -6.4, r: 0.8 },
  L5: { x: 11.2, y: UPPER, z: -6.4, r: -0.8 },
  // Ground floor.
  T2: { x: -4.9, y: 0, z: -8.7, r: 0.5 },
  T3: { x: 4.9, y: 0, z: -8.7, r: -0.5 },
  T6: { x: -12.6, y: 0, z: -14.4, r: 0.75 },
  T7: { x: 12.6, y: 0, z: -14.4, r: -0.75 },
  // Upper floor, further in.
  L2: { x: -11.4, y: UPPER, z: -16.4, r: 0.7 },
  L3: { x: 11.4, y: UPPER, z: -16.4, r: -0.7 },
  L1: { x: 0, y: UPPER, z: -21.6, r: 1.571 },
} satisfies Record<string, Place>;

export type SpotId = keyof typeof PLACES;
export type Spot = Place & { id: SpotId };

export const SPOT_IDS = Object.keys(PLACES) as [SpotId, ...SpotId[]];
export const SPOTS: readonly Spot[] = SPOT_IDS.map((id) => ({
  id,
  ...PLACES[id],
}));

export function isSpotId(value: unknown): value is SpotId {
  return typeof value === "string" && Object.hasOwn(PLACES, value);
}

export const spotOf = (id: SpotId): Spot => ({ id, ...PLACES[id] });

export const floorOf = (at: { y: number }): Floor => (at.y > 1 ? 2 : 1);

/** Where a car on this place stands. */
export function slotOf(id: SpotId): Slot {
  const { x, y, z } = PLACES[id];
  return { x, y, z };
}

/** Sorts cars the way visitors walk the hall: floor by floor, left to right. */
export function byWalk(a: Slot, b: Slot): number {
  return floorOf(a) - floorOf(b) || a.x - b.x || b.z - a.z;
}

/** The car to show first: the one most visible from the door. */
export function firstCar(cars: { spot: SpotId }[]): number {
  const first = bySight(cars)[0];
  return first ? cars.indexOf(first) : 0;
}

/** The cars, the most visible from the door first. */
export function bySight<C extends { spot: SpotId }>(cars: C[]): C[] {
  return cars.toSorted(
    (a, b) => SPOT_IDS.indexOf(a.spot) - SPOT_IDS.indexOf(b.spot),
  );
}
