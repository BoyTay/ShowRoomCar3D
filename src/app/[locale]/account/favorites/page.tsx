import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { listCardSpecs } from "@/lib/catalog/queries";
import { CarCard } from "@/components/catalog/car-card";
import { CarGridSkeleton } from "@/components/catalog/car-grid-skeleton";
import { CompareBar } from "@/components/compare/compare-bar";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { listFavoriteCars } from "@/lib/catalog/favorites";
import { createServerSupabase } from "@/lib/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/favorites">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Favorites" });
  return { title: t("title") };
}

async function FavoriteCars() {
  const [t, user] = await Promise.all([
    getTranslations("Favorites"),
    getCurrentUser(),
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const db = await createServerSupabase();
  const cars = await listFavoriteCars(db, user.id);
  const specs = await listCardSpecs(
    db,
    cars.map((car) => car.id),
  );

  if (cars.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border p-6 sm:p-8">
        <p className="font-medium">{t("empty")}</p>
        <Link href="/cars" className={buttonVariants()}>
          {t("browse")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="text-muted-foreground text-sm">
        {t("count", { count: cars.length })}
      </p>
      <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {cars.map((car) => (
          <li key={car.id}>
            <CarCard car={car} specs={specs.get(car.id)} favorited />
          </li>
        ))}
      </ul>
      <CompareBar />
    </>
  );
}

export default async function FavoritesPage() {
  const t = await getTranslations("Favorites");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<CarGridSkeleton label={t("loading")} />}>
        <FavoriteCars />
      </Suspense>
    </main>
  );
}
