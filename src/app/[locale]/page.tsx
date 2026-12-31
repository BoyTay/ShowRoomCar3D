import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { LobbyGrid } from "@/components/lobby/lobby-grid";
import { LobbyIslandLoader } from "@/components/lobby/lobby-island-loader";
import { LobbyShell } from "@/components/lobby/lobby-shell";
import { PhotosLater } from "@/components/lobby/photos-later";
import { tryLobbyCars } from "@/lib/catalog/lobby";
import { preconnectModels } from "@/lib/preconnect-models";
import { routing } from "@/i18n/routing";
import { shareMeta } from "@/lib/share";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return shareMeta({ title: t("title"), description: t("description") });
}

// Next 16 + cacheComponents: getLobbyCars is "use cache" (tag "lobby"), so the
// hero, heading and empty state belong to the prerendered shell. The island and
// the grid read cookies (currency, favourites) and stream in behind <Suspense>.
// If the read fails (null: a build without a database, say), the shell is not
// marked empty and both holes read the cars again at request time.
export default async function HomePage() {
  preconnectModels();
  const cars = await tryLobbyCars();
  return (
    <LobbyShell
      empty={cars?.length === 0}
      island={
        <Suspense fallback={null}>
          <LobbyIslandLoader />
        </Suspense>
      }
      grid={
        <PhotosLater>
          <Suspense fallback={null}>
            <LobbyGrid cars={cars} />
          </Suspense>
        </PhotosLater>
      }
    />
  );
}
