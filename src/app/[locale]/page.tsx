import { Suspense } from "react";
import { LobbyGrid } from "@/components/lobby/lobby-grid";
import { LobbyIslandLoader } from "@/components/lobby/lobby-island-loader";
import { LobbyShell } from "@/components/lobby/lobby-shell";
import { getLobbyCars } from "@/lib/catalog/lobby";

// Next 16 + cacheComponents: getLobbyCars is "use cache" (tag "lobby"), so the
// hero, heading and empty state belong to the prerendered shell. The island and
// the grid read cookies (currency, favourites) and stream in behind <Suspense>.
export default async function HomePage() {
  const cars = await getLobbyCars();
  return (
    <LobbyShell
      empty={cars.length === 0}
      island={
        <Suspense fallback={null}>
          <LobbyIslandLoader />
        </Suspense>
      }
      grid={
        <Suspense fallback={null}>
          <LobbyGrid cars={cars} />
        </Suspense>
      }
    />
  );
}
