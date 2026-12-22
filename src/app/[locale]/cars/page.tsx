import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CarCard } from "@/components/catalog/car-card";
import { CarGridSkeleton } from "@/components/catalog/car-grid-skeleton";
import { CarFilterForm } from "@/components/catalog/car-filters";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  PAGE_SIZE,
  parseCarFilters,
  toSearchParams,
} from "@/lib/catalog/filters";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { listCars, listFilterBrands } from "@/lib/catalog/queries";
import { createServerSupabase } from "@/lib/supabase/server";

// Next 16 + cacheComponents: `searchParams` is a Promise and a request-time API.
// It is awaited only inside <CarsResults>, which sits in <Suspense>, so the
// heading below stays in the static shell and the query streams in. The
// Supabase client reads cookies(), which is request-time too.

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cars">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Cars" });
  return { title: t("meta.title"), description: t("meta.description") };
}

const hrefFor = (qs: string) => (qs ? `/cars?${qs}` : "/cars");

async function CarsResults({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/cars">["searchParams"];
}) {
  const [t, sp] = await Promise.all([getTranslations("Cars"), searchParams]);
  const filters = parseCarFilters(sp);

  const db = await createServerSupabase();
  // One favourites query for the whole page (empty for guests), not one per card.
  const [{ items, total }, brands, favoriteIds] = await Promise.all([
    listCars(db, filters),
    listFilterBrands(db),
    getFavoriteIds(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
      <aside>
        <CarFilterForm filters={filters} brands={brands} />
      </aside>

      <section className="flex flex-col gap-6" aria-live="polite">
        <p className="text-muted-foreground text-sm">
          {t("count", { count: total })}
        </p>

        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed p-8">
            <p className="font-medium">
              {total > 0 ? t("emptyPage") : t("empty")}
            </p>
            <Link
              href={
                total > 0
                  ? hrefFor(toSearchParams(filters, { page: 1 }))
                  : "/cars"
              }
              className="text-sm underline"
            >
              {total > 0 ? t("firstPage") : t("filters.clear")}
            </Link>
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((car) => (
              <li key={car.id}>
                <CarCard car={car} favorited={favoriteIds.has(car.id)} />
              </li>
            ))}
          </ul>
        )}

        {pages > 1 ? (
          <nav
            className="flex items-center gap-4 text-sm"
            aria-label={t("pagination.label")}
          >
            {filters.page > 1 ? (
              <Link
                href={hrefFor(
                  toSearchParams(filters, { page: filters.page - 1 }),
                )}
                rel="prev"
                className="underline"
              >
                {t("pagination.prev")}
              </Link>
            ) : null}
            <span className="text-muted-foreground">
              {t("pagination.pageOf", { page: filters.page, pages })}
            </span>
            {filters.page < pages ? (
              <Link
                href={hrefFor(
                  toSearchParams(filters, { page: filters.page + 1 }),
                )}
                rel="next"
                className="underline"
              >
                {t("pagination.next")}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </div>
  );
}

export default async function CarsPage({
  searchParams,
}: PageProps<"/[locale]/cars">) {
  const t = await getTranslations("Cars");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col gap-6 px-5 py-10 lg:px-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense
        fallback={
          <CarGridSkeleton label={t("loading")} className="lg:pl-[18rem]" />
        }
      >
        <CarsResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
