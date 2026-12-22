import { IconPlus } from "@tabler/icons-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandForm } from "@/components/admin/brand-form";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { pickLocale, toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";

async function Brands() {
  const [user, t, locale] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    getLocale(),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff can read and write brands under RLS.
  const supabase = await createServerSupabase();
  const { data: brands, error } = await supabase
    .from("brands")
    .select("id, name, slug, country, description")
    .order("name");
  if (error) throw new Error(`brands query failed: ${error.message}`);

  return (
    <>
      <details open={brands.length === 0} className="rounded-lg border">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 font-medium">
          <IconPlus aria-hidden="true" className="size-4.5" />
          {t("brands.add")}
        </summary>
        <div className="border-t p-4">
          <BrandForm />
        </div>
      </details>

      {brands.length === 0 ? (
        <p className="text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {brands.map((brand) => {
            const description = toI18nText(brand.description);
            return (
              <li key={brand.id} className="p-4">
                <details>
                  <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3">
                    <span className="font-medium">{brand.name}</span>
                    <span className="text-muted-foreground font-mono text-xs">
                      {brand.slug}
                    </span>
                    {brand.country ? (
                      <span className="text-muted-foreground text-sm">
                        {brand.country}
                      </span>
                    ) : null}
                  </summary>
                  {description ? (
                    <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">
                      {pickLocale(description, locale as Locale)}
                    </p>
                  ) : null}
                  <div className="mt-4">
                    <BrandForm
                      brand={{
                        id: brand.id,
                        name: brand.name,
                        slug: brand.slug,
                        country: brand.country,
                        description,
                      }}
                    />
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default async function AdminBrandsPage() {
  const t = await getTranslations("AdminCatalog");
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("brands.title")}</h1>
      <Suspense>
        <Brands />
      </Suspense>
    </main>
  );
}
