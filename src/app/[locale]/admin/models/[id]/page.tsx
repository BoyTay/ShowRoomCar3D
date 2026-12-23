import { IconPencil, IconPlus } from "@tabler/icons-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { EditPanel } from "@/components/admin/edit-panel";
import { DeleteOption, OptionForm } from "@/components/admin/option-form";
import {
  BackLink,
  ListWithPanel,
  PageHead,
  Pill,
  Row,
  RowList,
} from "@/components/admin/parts";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { pickLocale, toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";
import { OPTION_TYPES } from "@/lib/validation/catalog";

const VND = {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
} as const;

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: string | string[] }>;
};

/** The paints, wheels and interiors customers choose from for one model. */
async function Options({ params, searchParams }: Props) {
  const [user, t, locale, format, { id }, { edit }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    getLocale(),
    getFormatter(),
    params,
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const modelId = z.uuid().safeParse(id);
  if (!modelId.success) notFound();

  // Session client: staff can read and write the catalog under RLS.
  const supabase = await createServerSupabase();
  const [model, rows] = await Promise.all([
    supabase
      .from("car_models")
      .select("id, name, brands(name)")
      .eq("id", modelId.data)
      .maybeSingle(),
    supabase
      .from("config_options")
      .select("id, type, name, price_delta, value_hex, is_default")
      .eq("model_id", modelId.data)
      .order("sort_order")
      .order("created_at"),
  ]);
  if (model.error)
    throw new Error(`car_models query failed: ${model.error.message}`);
  if (rows.error)
    throw new Error(`config_options query failed: ${rows.error.message}`);
  if (!model.data) notFound();
  const m = model.data;
  const here = `/admin/models/${m.id}`;

  const options = rows.data.map((o) => {
    const name = toI18nText(o.name) ?? { vi: "", en: "" };
    return { ...o, name, label: pickLocale(name, locale as Locale) };
  });
  const option = options.find((o) => o.id === edit);

  return (
    <>
      <div className="flex flex-col gap-2">
        <BackLink href="/admin/models">{t("models.back")}</BackLink>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageHead title={`${m.brands?.name ?? ""} ${m.name}`.trim()}>
            {t("options.intro")}
          </PageHead>
          <Link
            href={`${here}?edit=new`}
            scroll={false}
            className={buttonVariants({ variant: "outline" })}
          >
            <IconPlus aria-hidden="true" />
            {t("options.add")}
          </Link>
        </div>
      </div>

      <ListWithPanel
        panel={
          option ? (
            <EditPanel
              key={option.id}
              title={t("common.editName", { name: option.label })}
              closeHref={here}
            >
              <OptionForm
                modelId={m.id}
                option={{
                  id: option.id,
                  type: option.type,
                  nameVi: option.name.vi,
                  nameEn: option.name.en,
                  priceDelta: option.price_delta,
                  valueHex: option.value_hex,
                  isDefault: option.is_default,
                }}
              />
              <DeleteOption id={option.id} name={option.label} />
            </EditPanel>
          ) : edit === "new" ? (
            <EditPanel key="new" title={t("options.add")} closeHref={here}>
              <OptionForm modelId={m.id} />
            </EditPanel>
          ) : null
        }
      >
        <div className="flex flex-col gap-8">
          {OPTION_TYPES.map((type) => {
            const ofType = options.filter((o) => o.type === type);
            return (
              <section key={type} aria-labelledby={`type-${type}`}>
                <h2
                  id={`type-${type}`}
                  className="mb-2.5 text-lg font-semibold"
                >
                  {t(`options.types.${type}`)}
                </h2>
                {ofType.length === 0 ? (
                  <p className="text-muted-foreground">{t("options.empty")}</p>
                ) : (
                  <RowList>
                    {ofType.map((o) => (
                      <Row key={o.id} current={o.id === option?.id}>
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                          {o.value_hex ? (
                            <span
                              aria-hidden="true"
                              className="size-6 shrink-0 rounded-full border"
                              style={{ backgroundColor: o.value_hex }}
                            />
                          ) : null}
                          <span className="font-semibold">{o.label}</span>
                          {o.is_default ? (
                            <Pill tone="plain">{t("options.default")}</Pill>
                          ) : null}
                        </div>
                        <span className="text-[0.9375rem] tabular-nums">
                          {o.price_delta === 0
                            ? t("options.noExtra")
                            : `+${format.number(o.price_delta, VND)}`}
                        </span>
                        <Link
                          href={`${here}?edit=${o.id}`}
                          scroll={false}
                          aria-label={t("common.editName", { name: o.label })}
                          className={buttonVariants({
                            variant: "ghost",
                            size: "icon",
                          })}
                        >
                          <IconPencil aria-hidden="true" />
                        </Link>
                      </Row>
                    ))}
                  </RowList>
                )}
              </section>
            );
          })}
        </div>
      </ListWithPanel>
    </>
  );
}

export default function AdminModelPage({
  params,
  searchParams,
}: PageProps<"/[locale]/admin/models/[id]">) {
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
        <Options
          params={params}
          searchParams={searchParams as Props["searchParams"]}
        />
      </Suspense>
    </main>
  );
}
