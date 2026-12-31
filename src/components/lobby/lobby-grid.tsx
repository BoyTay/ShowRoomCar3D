import { io } from "next/cache";
import { CarCard } from "@/components/catalog/car-card";
import { CompareBar } from "@/components/compare/compare-bar";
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
  except,
  limit,
}: {
  cars: LobbyCar[] | null;
  /** A car to leave out, by id: the one whose page this is. */
  except?: string;
  limit?: number;
}) {
  // Per visitor: stay out of every prerender, the runtime prefetch included,
  // where the auth check would read the clock and fetch after it is sealed.
  await io();
  const all = shellCars ?? (await tryLobbyCars());
  if (!all) return null;
  const cars = all.filter((car) => car.id !== except).slice(0, limit);
  const favoriteIds = await getFavoriteIds();
  return (
    <>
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
                // Already built by publicAssetUrl, which leaves such URLs alone.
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
      {/* On a car's page, clear of the phone's dock with the price. */}
      <CompareBar className={except ? "mt-8 max-lg:bottom-20" : "mt-8"} />
    </>
  );
}
