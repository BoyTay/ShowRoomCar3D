import { io } from "next/cache";
import { headers } from "next/headers";
import { Suspense } from "react";
import { tryLobbyCars } from "@/lib/catalog/lobby";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { getCurrency } from "@/lib/currency";
import { getRequestRates } from "@/lib/rates/display";
import { LobbyIsland } from "./lobby-island";
import { PreloadCanvas } from "./preload-canvas";

/** Milliseconds the hero picture has the line to itself. */
const HINT_DELAY = 300;

/**
 * Lets the browser fetch the 3D code before React has started. The hint is sent
 * a moment after the page: sent with it, the 3D code took the line from the
 * hero picture and the page's own scripts.
 */
async function LatePreload() {
  await new Promise((done) => setTimeout(done, HINT_DELAY));
  return <PreloadCanvas />;
}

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
  // Data saver starts in 2D: do not spend its bytes on the 3D bundle.
  const saveData = (await headers()).get("save-data") === "on";
  return (
    <>
      {/* A boundary of its own, or the island would wait for the bundle too. */}
      <Suspense fallback={null}>
        {cars.length > 0 && !saveData ? <LatePreload /> : null}
      </Suspense>
      <LobbyIsland
        cars={cars}
        currency={currency}
        rates={rates}
        favoriteIds={[...favoriteIds]}
      />
    </>
  );
}
