import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import type { Metadata } from "next";
import { shareMeta } from "@/lib/share";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { preload } from "react-dom";
import { CarCard } from "@/components/catalog/car-card";
import { CarGridSkeleton } from "@/components/catalog/car-grid-skeleton";
import { CarFilterForm, FILTERS_ID } from "@/components/catalog/car-filters";
import { FilterChips } from "@/components/catalog/filter-chips";
import { SortSelect } from "@/components/catalog/sort-select";
import { CompareBar } from "@/components/compare/compare-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  CAR_SORTS,
  PAGE_SIZE,
  parseCarFilters,
  toSearchParams,
} from "@/lib/catalog/filters";
import { tryFirstCover } from "@/lib/catalog/first-cover";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import {
  listCardSpecs,
  listCars,
  listFilterBrands,
} from "@/lib/catalog/queries";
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
  const title = t("meta.title");
  const description = t("meta.description");
  return { title, description, ...shareMeta({ title, description }) };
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
  const specs = await listCardSpecs(
    db,
    items.map((car) => car.id),
  );
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-12">
      <aside className="max-lg:contents">
        <CarFilterForm filters={filters} brands={brands} />
      </aside>

      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <p className="mr-auto" role="status">
            {t("count", { count: total })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="lg"
            popoverTarget={FILTERS_ID}
            className="lg:hidden"
          >
            <IconAdjustmentsHorizontal aria-hidden="true" />
            {t("filters.open")}
          </Button>
          <SortSelect
            form={FILTERS_ID}
            name="sort"
            aria-label={t("filters.sort")}
            defaultValue={filters.sort}
            className="w-auto"
          >
            {CAR_SORTS.map((v) => (
              <option key={v} value={v}>
                {t(`filters.sorts.${v}`)}
              </option>
            ))}
          </SortSelect>
        </div>
        <FilterChips filters={filters} brands={brands} />

        {items.length === 0 ? (
          <div className="flex flex-col items-start gap-3 py-14">
            <h2 className="text-xl">
              {total > 0 ? t("emptyPage") : t("empty")}
            </h2>
            {total > 0 ? null : (
              <p className="text-muted-foreground">{t("emptyHint")}</p>
            )}
            <Link
              href={
                total > 0
                  ? hrefFor(toSearchParams(filters, { page: 1 }))
                  : "/cars"
              }
              className={buttonVariants({ size: "lg" })}
            >
              {total > 0 ? t("firstPage") : t("filters.clear")}
            </Link>
          </div>
        ) : (
          <ul className="grid gap-x-7 gap-y-10 sm:grid-cols-2">
            {items.map((car, i) => (
              <li key={car.id}>
                <CarCard
                  car={car}
                  specs={specs.get(car.id)}
                  favorited={favoriteIds.has(car.id)}
                  first={i === 0}
                />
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
                className={buttonVariants({ variant: "outline", size: "lg" })}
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
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {t("pagination.next")}
              </Link>
            ) : null}
          </nav>
        ) : null}
        <CompareBar />
      </section>
    </div>
  );
}

export default async function CarsPage({
  searchParams,
}: PageProps<"/[locale]/cars">) {
  const [t, cover] = await Promise.all([
    getTranslations("Cars"),
    tryFirstCover(),
  ]);
  // The list streams in after the shell, and its first photo is the largest
  // thing on a phone: name it here so it downloads meanwhile. On a filtered
  // list it may be the wrong one, which costs one small file.
  if (cover) preload(cover, { as: "image", fetchPriority: "high" });
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col gap-6 px-5 py-10 lg:px-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense
        fallback={
          <CarGridSkeleton label={t("loading")} className="lg:pl-[20rem]" />
        }
      >
        <CarsResults searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
