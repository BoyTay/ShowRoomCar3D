import { io } from "next/cache";
import { CarCard } from "@/components/catalog/car-card";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { tryLobbyCars } from "@/lib/catalog/lobby";
import type { LobbyCar } from "@/lib/lobby/types";

/**
 * The 2D grid of the cars in the hall: the 2D mode, the content for visitors
 * without JS and for search engines. Reads the favourites (cookies): render
 * inside <Suspense>. `cars` is null when the page could not read them while
 * prerendering; the grid then reads them itself, at request time.
 */
export async function LobbyGrid({
  cars: shellCars,
}: {
  cars: LobbyCar[] | null;
}) {
  // Per visitor: stay out of every prerender, the runtime prefetch included,
  // where the auth check would read the clock and fetch after it is sealed.
  await io();
  const cars = shellCars ?? (await tryLobbyCars());
  if (!cars) return null;
  const favoriteIds = await getFavoriteIds();
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
      {cars.map((car) => (
        <li key={car.id}>
          <CarCard
            car={{
              id: car.id,
              slug: car.slug,
              brand_name: car.brandName,
              model_name: car.modelName,
              year: car.year,
              price: car.priceVnd,
              status: car.status,
              // Already absolute; publicAssetUrl passes absolute URLs through.
              thumbnail_url: car.thumbnailUrl,
            }}
            specs={{
              horsepower: car.specs.horsepower,
              accel_0_100: car.specs.accel0100,
            }}
            favorited={favoriteIds.has(car.id)}
          />
        </li>
      ))}
    </ul>
  );
}
