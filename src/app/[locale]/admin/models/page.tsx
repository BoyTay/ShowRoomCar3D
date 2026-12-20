import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModelForm } from "@/components/admin/model-form";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { createServerSupabase } from "@/lib/supabase/server";

async function Models() {
  const [user, t, tBody] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCatalog"),
    getTranslations("Cars.filters.bodyTypes"),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff can read and write models under RLS.
  const supabase = await createServerSupabase();
  const [models, brands] = await Promise.all([
    supabase
      .from("car_models")
      .select("id, name, slug, body_type, brands(name)")
      .order("name"),
    supabase.from("brands").select("id, name").order("name"),
  ]);
  if (models.error)
    throw new Error(`car_models query failed: ${models.error.message}`);
  if (brands.error)
    throw new Error(`brands query failed: ${brands.error.message}`);

  return (
    <>
      <section aria-labelledby="model-add" className="flex flex-col gap-3">
        <h2 id="model-add" className="text-lg font-medium">
          {t("models.add")}
        </h2>
        {brands.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("models.noBrands")}{" "}
            <Link href="/admin/brands" className="underline">
              {t("models.addBrand")}
            </Link>
          </p>
        ) : (
          <ModelForm brands={brands.data} />
        )}
      </section>

      {models.data.length === 0 ? (
        <p className="text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground border-b">
              <tr>
                <th className="py-2 pr-4 font-medium">{t("models.brand")}</th>
                <th className="py-2 pr-4 font-medium">{t("common.name")}</th>
                <th className="py-2 pr-4 font-medium">{t("common.slug")}</th>
                <th className="py-2 pr-4 font-medium">
                  {t("models.bodyType")}
                </th>
                <th className="py-2 font-medium">
                  <span className="sr-only">{t("models.manage")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {models.data.map((model) => (
                <tr key={model.id} className="border-b last:border-0">
                  <td className="py-2 pr-4">{model.brands?.name}</td>
                  <td className="py-2 pr-4">{model.name}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{model.slug}</td>
                  <td className="py-2 pr-4">{tBody(model.body_type)}</td>
                  <td className="py-2">
                    <Link
                      href={`/admin/models/${model.id}`}
                      className="underline"
                    >
                      {t("models.manage")}
                      <span className="sr-only"> {model.name}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default async function AdminModelsPage() {
  const t = await getTranslations("AdminCatalog");
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("models.title")}</h1>
      <Suspense>
        <Models />
      </Suspense>
    </main>
  );
}
