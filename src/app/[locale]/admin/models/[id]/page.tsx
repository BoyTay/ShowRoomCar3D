import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ModelForm } from "@/components/admin/model-form";
import { DeleteOptionForm, OptionForm } from "@/components/admin/option-form";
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

async function ModelEditor({ params }: { params: Promise<{ id: string }> }) {
  const [user, t, locale, format, { id }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    getLocale(),
    getFormatter(),
    params,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const modelId = z.uuid().safeParse(id);
  if (!modelId.success) notFound();

  // Session client: staff can read and write the catalog under RLS.
  const supabase = await createServerSupabase();
  const [model, brands, options] = await Promise.all([
    supabase
      .from("car_models")
      .select("id, brand_id, name, slug, body_type, description")
      .eq("id", modelId.data)
      .maybeSingle(),
    supabase.from("brands").select("id, name").order("name"),
    supabase
      .from("config_options")
      .select("id, type, name, price_delta, value_hex, is_default")
      .eq("model_id", modelId.data)
      .order("sort_order")
      .order("created_at"),
  ]);
  if (model.error)
    throw new Error(`car_models query failed: ${model.error.message}`);
  if (brands.error)
    throw new Error(`brands query failed: ${brands.error.message}`);
  if (options.error)
    throw new Error(`config_options query failed: ${options.error.message}`);
  if (!model.data) notFound();
  const m = model.data;

  return (
    <>
      <Link href="/admin/models" className="text-sm underline">
        {t("models.back")}
      </Link>
      <h1 className="text-2xl font-semibold">{m.name}</h1>

      <section aria-labelledby="model-details" className="flex flex-col gap-3">
        <h2 id="model-details" className="text-lg font-medium">
          {t("models.details")}
        </h2>
        <ModelForm
          brands={brands.data}
          model={{
            id: m.id,
            brandId: m.brand_id,
            name: m.name,
            slug: m.slug,
            bodyType: m.body_type,
            description: toI18nText(m.description),
          }}
        />
      </section>

      <section aria-labelledby="options" className="flex flex-col gap-4">
        <h2 id="options" className="text-lg font-medium">
          {t("options.title")}
        </h2>
        {OPTION_TYPES.map((type) => {
          const ofType = options.data.filter((o) => o.type === type);
          return (
            <div key={type} className="flex flex-col gap-2">
              <h3 className="font-medium">{t(`options.types.${type}`)}</h3>
              {ofType.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  {t("options.empty")}
                </p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg border">
                  {ofType.map((o) => {
                    const name = toI18nText(o.name) ?? { vi: "", en: "" };
                    const label = pickLocale(name, locale as Locale);
                    return (
                      <li key={o.id} className="p-4">
                        <details>
                          <summary className="flex cursor-pointer flex-wrap items-center gap-x-3">
                            {o.value_hex ? (
                              <span
                                aria-hidden
                                className="inline-block size-4 rounded-full border"
                                style={{ backgroundColor: o.value_hex }}
                              />
                            ) : null}
                            <span className="font-medium">{label}</span>
                            <span className="text-muted-foreground text-sm">
                              {`+${format.number(o.price_delta, VND)}`}
                            </span>
                            {o.is_default ? (
                              <span className="rounded-full border px-2 text-xs">
                                {t("options.default")}
                              </span>
                            ) : null}
                          </summary>
                          <div className="mt-4 flex flex-col gap-4">
                            <OptionForm
                              modelId={m.id}
                              option={{
                                id: o.id,
                                type: o.type,
                                nameVi: name.vi,
                                nameEn: name.en,
                                priceDelta: o.price_delta,
                                valueHex: o.value_hex,
                                isDefault: o.is_default,
                              }}
                            />
                            <DeleteOptionForm id={o.id} name={label} />
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        <div className="flex flex-col gap-3">
          <h3 className="font-medium">{t("options.add")}</h3>
          <OptionForm modelId={m.id} />
        </div>
      </section>
    </>
  );
}

export default function AdminModelPage({
  params,
}: PageProps<"/[locale]/admin/models/[id]">) {
  return (
    <main className="flex flex-col gap-6">
      <Suspense>
        <ModelEditor params={params} />
      </Suspense>
    </main>
  );
}
