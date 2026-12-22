import { io } from "next/cache";
import { tryLobbyCars } from "@/lib/catalog/lobby";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { getCurrency } from "@/lib/currency";
import { getRequestRates } from "@/lib/rates/display";
import { LobbyIsland } from "./lobby-island";

/**
 * Server half of the island: the cached lobby cars plus the per-visitor bits
 * (currency cookie, rates, favourites). Reads cookies: render inside <Suspense>.
 */
export async function LobbyIslandLoader() {
  // The rates read the clock (staleness check): keep this out of any prerender,
  // including the runtime prefetch that already has the cookies.
  await io();
  const [cars, currency, { rates }, favoriteIds] = await Promise.all([
    tryLobbyCars(),
    getCurrency(),
    getRequestRates(),
    getFavoriteIds(),
  ]);
  if (!cars) return null;
  return (
    <LobbyIsland
      cars={cars}
      currency={currency}
      rates={rates}
      favoriteIds={[...favoriteIds]}
    />
  );
}
