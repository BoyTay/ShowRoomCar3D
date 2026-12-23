import { IconAdjustments, IconPencil, IconPlus } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditPanel } from "@/components/admin/edit-panel";
import { ModelForm } from "@/components/admin/model-form";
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

async function Models({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, tBody, { edit }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    getTranslations("Cars.filters.bodyTypes"),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff can read and write models under RLS.
  const supabase = await createServerSupabase();
  const [models, brands] = await Promise.all([
    supabase
      .from("car_models")
      .select(
        "id, brand_id, name, slug, body_type, description, brands(name), cars(count), config_options(count)",
      )
      .order("name"),
    supabase.from("brands").select("id, name").order("name"),
  ]);
  if (models.error)
    throw new Error(`car_models query failed: ${models.error.message}`);
  if (brands.error)
    throw new Error(`brands query failed: ${brands.error.message}`);

  const model = models.data.find((m) => m.id === edit);
  const adding = edit === "new" || models.data.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHead title={t("models.title")}>{t("models.intro")}</PageHead>
        <Link
          href="/admin/models?edit=new"
          scroll={false}
          className={buttonVariants({ variant: "outline" })}
        >
          <IconPlus aria-hidden="true" />
          {t("models.add")}
        </Link>
      </div>
      <ListWithPanel
        panel={
          model ? (
            <EditPanel
              key={model.id}
              title={t("common.editName", { name: model.name })}
              closeHref="/admin/models"
            >
              <ModelForm
                brands={brands.data}
                model={{
                  id: model.id,
                  brandId: model.brand_id,
                  name: model.name,
                  slug: model.slug,
                  bodyType: model.body_type,
                  description: toI18nText(model.description),
                }}
              />
            </EditPanel>
          ) : adding ? (
            <EditPanel
              key="new"
              title={t("models.add")}
              closeHref="/admin/models"
            >
              {brands.data.length === 0 ? (
                <p className="text-muted-foreground">
                  {t("models.noBrands")}{" "}
                  <Link
                    href="/admin/brands"
                    className="underline underline-offset-4"
                  >
                    {t("models.addBrand")}
                  </Link>
                </p>
              ) : (
                <ModelForm brands={brands.data} />
              )}
            </EditPanel>
          ) : null
        }
      >
        {models.data.length === 0 ? (
          <p className="text-muted-foreground">{t("common.empty")}</p>
        ) : (
          <RowList>
            {models.data.map((m) => (
              <Row key={m.id} current={m.id === model?.id}>
                <div className="min-w-0 flex-1 max-sm:basis-3/5">
                  <span className="block font-semibold">
                    {`${m.brands?.name ?? ""} ${m.name}`.trim()}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {tBody(m.body_type)}
                  </span>
                </div>
                <p className="text-muted-foreground text-[0.9375rem] tabular-nums max-sm:order-last max-sm:mr-auto">
                  {t("models.uses", { cars: m.cars[0]?.count ?? 0 })}
                </p>
                <Link
                  href={`/admin/models/${m.id}`}
                  aria-label={t("options.manage", {
                    name: m.name,
                    count: m.config_options[0]?.count ?? 0,
                  })}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: "max-sm:order-last",
                  })}
                >
                  <IconAdjustments aria-hidden="true" />
                  {t("options.count", {
                    count: m.config_options[0]?.count ?? 0,
                  })}
                </Link>
                <Link
                  href={`/admin/models?edit=${m.id}`}
                  scroll={false}
                  aria-label={t("common.editName", { name: m.name })}
                  className={buttonVariants({ variant: "ghost", size: "icon" })}
                >
                  <IconPencil aria-hidden="true" />
                </Link>
              </Row>
            ))}
          </RowList>
        )}
      </ListWithPanel>
    </>
  );
}

export default function AdminModelsPage({
  searchParams,
}: PageProps<"/[locale]/admin/models">) {
  return (
    <main className="flex flex-col gap-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-14 w-72" />
            <Skeleton className="h-96 rounded-lg" />
          </>
        }
      >
        <Models searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
