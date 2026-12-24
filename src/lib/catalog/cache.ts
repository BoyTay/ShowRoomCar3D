import { revalidateTag, updateTag } from "next/cache";

/**
 * Cache tags of the public car detail (see getPublicCarDetail). Every cached
 * published car carries `cars`, `car:<slug>` and `car-id:<id>`; a lookup that
 * found nothing carries only `car-misses`.
 */
export const CARS_TAG = "cars";
export const CAR_MISS_TAG = "car-misses";
/** Tag of the cached 3D lobby car list (see getLobbyCars). */
export const LOBBY_TAG = "lobby";
export const carTag = (slug: string) => `car:${slug}`;
export const carIdTag = (id: string) => `car-id:${id}`;

/**
 * Expires what the public pages cache about one car, so the next visit
 * reads it again (Server Actions only: updateTag). It goes by id because the
 * actions know the id and a slug may be changing: the old slug's entry carries
 * the id tag too. Also drops cached "not found" lookups, so a car that was just
 * published, created or renamed is not hidden by one, and the cached 3D lobby
 * list, which shows the car's name, price, status, files and slot.
 */
export function invalidateCar(carId: string): void {
  updateTag(carIdTag(carId));
  updateTag(CAR_MISS_TAG);
  updateTag(LOBBY_TAG);
}

/**
 * The same for an order that changed the car's status, from Server Actions and
 * route handlers alike.
 */
export function expireCarStatus(carId: string): void {
  revalidateTag(carIdTag(carId), { expire: 0 });
  revalidateTag(LOBBY_TAG, { expire: 0 });
}

/** Expires every cached public car, for changes shared by many cars (brand, model). */
export function invalidateCatalog(): void {
  updateTag(CARS_TAG);
  updateTag(LOBBY_TAG);
}
