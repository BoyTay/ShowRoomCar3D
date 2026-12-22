import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LOBBY_GRID_ID } from "./ids";

/**
 * Layout of the home page: the dark poster hero with the heading (the LCP
 * element stays text), the client island on top of it, and the 2D grid below.
 * An empty lobby shows only a message and a link to /cars: no island, so the 3D
 * bundle is never requested. `island` and `grid` arrive as slots so the page can
 * wrap them in <Suspense> and this stays a plain, testable component.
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
      <section className="group/hall relative isolate flex min-h-[calc(100svh-var(--header-height))] flex-col overflow-hidden bg-[radial-gradient(120%_80%_at_50%_15%,#2a3142_0%,#141821_45%,#07080b_100%)] text-white">
        {empty ? null : island}
        {/* Above the canvas but click-through, so the hall stays draggable. */}
        <div className="pointer-events-none relative z-[1] mx-auto flex w-full max-w-[85rem] flex-col gap-3 px-5 pt-16 transition-opacity max-md:group-has-[[role=dialog]]/hall:opacity-0 lg:px-10">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {t("title")}
          </h1>
          <p className="max-w-xl text-white/80">{t("subtitle")}</p>
          {empty ? (
            <div className="pointer-events-auto mt-6 flex flex-col items-start gap-3">
              <p className="font-medium">{t("empty")}</p>
              <Link
                href="/cars"
                className={buttonVariants({ variant: "scene" })}
              >
                {t("allCars")}
              </Link>
            </div>
          ) : null}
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
