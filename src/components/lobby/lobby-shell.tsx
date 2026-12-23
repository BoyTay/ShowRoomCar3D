import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { HeroActions } from "./hero-actions";
import { LOBBY_GRID_ID } from "./ids";

/**
 * Layout of the home page: the showroom at night as a photo, the client island
 * drawing the same view in 3D over it, the heading and buttons, and the 2D grid
 * below. An empty lobby shows only a message and a link to /cars: no island, so
 * the 3D bundle is never requested. `island` and `grid` arrive as slots so the
 * page can wrap them in <Suspense> and this stays a plain, testable component.
 * The hero's classes are in globals.css.
 */
export function LobbyShell({
  empty,
  island,
  grid,
}: {
  empty: boolean;
  island: ReactNode;
  grid: ReactNode;
}) {
  const t = useTranslations("Lobby");
  return (
    <main className="flex w-full flex-1 flex-col">
      <section className="hall group/hall">
        <picture>
          <source
            media="(max-width: 767px)"
            type="image/avif"
            srcSet="/facade/small.avif"
          />
          <source media="(max-width: 767px)" srcSet="/facade/small.webp" />
          <source type="image/avif" srcSet="/facade/wide.avif" />
          <img src="/facade/wide.webp" alt="" fetchPriority="high" />
        </picture>
        {empty ? null : island}
        <div className="hero">
          <h1>
            {t("title")}
            <span>{t("tagline")}</span>
          </h1>
          <p className="hero-text">{t("subtitle")}</p>
          {empty ? (
            <div className="hero-acts">
              <p className="basis-full font-medium">{t("empty")}</p>
              <Link
                href="/cars"
                className={buttonVariants({ variant: "scene" })}
              >
                {t("allCars")}
              </Link>
            </div>
          ) : (
            <HeroActions />
          )}
        </div>
      </section>

      {empty ? null : (
        <section
          id={LOBBY_GRID_ID}
          aria-labelledby={`${LOBBY_GRID_ID}-title`}
          className="mx-auto flex w-full max-w-[85rem] scroll-mt-20 flex-col gap-6 px-5 py-10 lg:px-10"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2
              id={`${LOBBY_GRID_ID}-title`}
              className="text-2xl font-semibold tracking-tight"
            >
              {t("gridTitle")}
            </h2>
            <Link
              href="/cars"
              className="flex min-h-11 items-center text-sm underline underline-offset-4"
            >
              {t("allCars")}
            </Link>
          </div>
          {grid}
        </section>
      )}
    </main>
  );
}
