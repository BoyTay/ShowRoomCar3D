import { IconPencil, IconPlus } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandForm } from "@/components/admin/brand-form";
import { EditPanel } from "@/components/admin/edit-panel";
import {
  ListWithPanel,
  PageHead,
  Row,
  RowList,
} from "@/components/admin/parts";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";

type Search = { edit?: string | string[] };

async function Brands({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, { edit }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff can read and write brands under RLS.
  const supabase = await createServerSupabase();
  const { data: brands, error } = await supabase
    .from("brands")
    .select("id, name, slug, country, description, car_models(id, cars(count))")
    .order("name");
  if (error) throw new Error(`brands query failed: ${error.message}`);

  const brand = brands.find((b) => b.id === edit);
  const adding = edit === "new" || brands.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHead title={t("brands.title")}>{t("brands.intro")}</PageHead>
        <Link
          href="/admin/brands?edit=new"
          scroll={false}
          className={buttonVariants({ variant: "outline" })}
        >
          <IconPlus aria-hidden="true" />
          {t("brands.add")}
        </Link>
      </div>
      <ListWithPanel
        panel={
          brand ? (
            <EditPanel
              key={brand.id}
              title={t("common.editName", { name: brand.name })}
              closeHref="/admin/brands"
            >
              <BrandForm
                brand={{
                  id: brand.id,
                  name: brand.name,
                  slug: brand.slug,
                  country: brand.country,
                  description: toI18nText(brand.description),
                }}
              />
            </EditPanel>
          ) : adding ? (
            <EditPanel
              key="new"
              title={t("brands.add")}
              closeHref="/admin/brands"
            >
              <BrandForm />
            </EditPanel>
          ) : null
        }
      >
        {brands.length === 0 ? (
          <p className="text-muted-foreground">{t("common.empty")}</p>
        ) : (
          <RowList>
            {brands.map((b) => {
              const cars = b.car_models.reduce(
                (sum, m) => sum + (m.cars[0]?.count ?? 0),
                0,
              );
              return (
                <Row key={b.id} current={b.id === brand?.id}>
                  <div className="min-w-0 flex-1">
                    <span className="block font-semibold">{b.name}</span>
                    {b.country ? (
                      <span className="text-muted-foreground block text-sm">
                        {b.country}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground text-[0.9375rem] tabular-nums max-sm:order-last max-sm:basis-full">
                    {t("brands.uses", { models: b.car_models.length, cars })}
                  </p>
                  <Link
                    href={`/admin/brands?edit=${b.id}`}
                    scroll={false}
                    aria-label={t("common.editName", { name: b.name })}
                    className={buttonVariants({
                      variant: "ghost",
                      size: "icon",
                    })}
                  >
                    <IconPencil aria-hidden="true" />
                  </Link>
                </Row>
              );
            })}
          </RowList>
        )}
      </ListWithPanel>
    </>
  );
}

export default function AdminBrandsPage({
  searchParams,
}: PageProps<"/[locale]/admin/brands">) {
  return (
    <main className="flex flex-col gap-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-14 w-72" />
            <Skeleton className="h-72 rounded-lg" />
          </>
        }
      >
        <Brands searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
