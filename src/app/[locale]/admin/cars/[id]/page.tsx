import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import {
  CarDescriptionForm,
  CarForm,
  LicenseForm,
  PublishToggle,
  SlotForm,
  SpecsForm,
} from "@/components/admin/car-forms";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}

async function CarEditor({ params }: { params: Promise<{ id: string }> }) {
  const [user, t, { id }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCars"),
    params,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const carId = z.uuid().safeParse(id);
  if (!carId.success) notFound();

  // Session client: staff can read and write the catalog under RLS.
  const supabase = await createServerSupabase();
  const [car, models] = await Promise.all([
    supabase
      .from("cars")
      .select(
        "id, model_id, slug, vin, year, price, condition, fuel_type, mileage_km, description, is_published, model_license, model_author, model_source_url, model_downloaded_at, car_specs(*), showroom_slots(*)",
      )
      .eq("id", carId.data)
      .maybeSingle(),
    supabase.from("car_models").select("id, name, brands(name)").order("name"),
  ]);
  if (car.error) throw new Error(`cars query failed: ${car.error.message}`);
  if (models.error)
    throw new Error(`car_models query failed: ${models.error.message}`);
  if (!car.data) notFound();
  const c = car.data;
  const specs = c.car_specs;
  const slot = c.showroom_slots;

  return (
    <>
      <Link href="/admin/cars" className="text-sm underline">
        {t("edit.back")}
      </Link>
      <h1 className="text-2xl font-semibold">{c.slug}</h1>

      <Section id="car-publication" title={t("edit.publication")}>
        <PublishToggle carId={c.id} published={c.is_published} />
      </Section>

      <Section id="car-general" title={t("edit.general")}>
        <CarForm
          models={models.data.map((m) => ({
            id: m.id,
            label: `${m.brands?.name ?? ""} ${m.name}`.trim(),
          }))}
          car={{
            id: c.id,
            modelId: c.model_id,
            slug: c.slug,
            vin: c.vin,
            year: c.year,
            price: c.price,
            condition: c.condition,
            fuelType: c.fuel_type,
            mileageKm: c.mileage_km,
            description: toI18nText(c.description),
          }}
        />
      </Section>

      <Section id="car-specs" title={t("edit.specs")}>
        <SpecsForm
          carId={c.id}
          specs={
            specs
              ? {
                  horsepower: specs.horsepower,
                  torqueNm: specs.torque_nm,
                  topSpeedKmh: specs.top_speed_kmh,
                  accel0100: specs.accel_0_100,
                  transmission: specs.transmission,
                }
              : null
          }
        />
      </Section>

      <Section id="car-description" title={t("edit.description")}>
        <CarDescriptionForm
          car={{
            id: c.id,
            modelId: c.model_id,
            slug: c.slug,
            vin: c.vin,
            year: c.year,
            price: c.price,
            condition: c.condition,
            fuelType: c.fuel_type,
            mileageKm: c.mileage_km,
            description: toI18nText(c.description),
          }}
        />
      </Section>

      <Section id="car-media" title={t("edit.media")}>
        <p className="text-muted-foreground text-sm">{t("edit.nextStep")}</p>
      </Section>

      <Section id="car-model3d" title={t("edit.model3d")}>
        <p className="text-muted-foreground text-sm">{t("edit.nextStep")}</p>
      </Section>

      <Section id="car-license" title={t("edit.license")}>
        <LicenseForm
          carId={c.id}
          license={{
            modelLicense: c.model_license,
            modelAuthor: c.model_author,
            modelSourceUrl: c.model_source_url,
            modelDownloadedAt: c.model_downloaded_at,
          }}
        />
      </Section>

      <Section id="car-slot" title={t("edit.slot")}>
        <SlotForm
          carId={c.id}
          slot={
            slot
              ? {
                  posX: slot.pos_x,
                  posY: slot.pos_y,
                  posZ: slot.pos_z,
                  rotY: slot.rot_y,
                  scale: slot.scale,
                }
              : null
          }
        />
      </Section>
    </>
  );
}

export default function AdminCarPage({
  params,
}: PageProps<"/[locale]/admin/cars/[id]">) {
  return (
    <main className="flex flex-col gap-6">
      <Suspense>
        <CarEditor params={params} />
      </Suspense>
    </main>
  );
}
