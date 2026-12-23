import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink, PageHead } from "@/components/admin/parts";
import { NewCarForm } from "@/components/admin/car-forms";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { createServerSupabase } from "@/lib/supabase/server";

async function NewCar() {
  const [user, t] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCars"),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff read the catalog under RLS.
  const supabase = await createServerSupabase();
  const { data: models, error } = await supabase
    .from("car_models")
    .select("id, name, brands(name)")
    .order("name");
  if (error) throw new Error(`car_models query failed: ${error.message}`);

  return (
    <>
      <BackLink href="/admin/cars">{t("edit.back")}</BackLink>
      <PageHead title={t("new.title")}>{t("new.hint")}</PageHead>
      {models.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          {t("new.noModels")}{" "}
          <Link href="/admin/models" className="underline">
            {t("new.addModel")}
          </Link>
        </p>
      ) : (
        <NewCarForm
          models={models.map((m) => ({
            id: m.id,
            label: `${m.brands?.name ?? ""} ${m.name}`.trim(),
          }))}
        />
      )}
    </>
  );
}

export default function AdminNewCarPage() {
  return (
    <main className="flex flex-col gap-6">
      <Suspense>
        <NewCar />
      </Suspense>
    </main>
  );
}
