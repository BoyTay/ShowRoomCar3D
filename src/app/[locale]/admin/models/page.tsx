import { IconPlus } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminTable } from "@/components/admin/parts";
import { ModelForm } from "@/components/admin/model-form";
import { buttonVariants } from "@/components/ui/button";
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
      <details open={models.data.length === 0} className="rounded-lg border">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 font-medium">
          <IconPlus aria-hidden="true" className="size-4.5" />
          {t("models.add")}
        </summary>
        <div className="border-t p-4">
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
        </div>
      </details>

      {models.data.length === 0 ? (
        <p className="text-muted-foreground">{t("common.empty")}</p>
      ) : (
        <AdminTable>
          <thead>
            <tr>
              <th>{t("models.brand")}</th>
              <th>{t("common.name")}</th>
              <th>{t("common.slug")}</th>
              <th>{t("models.bodyType")}</th>
              <th>
                <span className="sr-only">{t("models.manage")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {models.data.map((model) => (
              <tr key={model.id}>
                <td>{model.brands?.name}</td>
                <td>{model.name}</td>
                <td className="font-mono text-xs">{model.slug}</td>
                <td>{tBody(model.body_type)}</td>
                <td>
                  <Link
                    href={`/admin/models/${model.id}`}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    {t("models.manage")}
                    <span className="sr-only"> {model.name}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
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
