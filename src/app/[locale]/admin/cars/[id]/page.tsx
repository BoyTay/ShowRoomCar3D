import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/admin/parts";
import { z } from "zod";
import {
  CarDescriptionForm,
  CarForm,
  LicenseForm,
  PublishToggle,
  SpecsForm,
} from "@/components/admin/car-forms";
import { Car3dButton } from "@/components/catalog/car-3d-button";
import { SpotForm } from "@/components/admin/spot-form";
import { MediaList, type MediaItem } from "@/components/admin/media-list";
import { UploadField } from "@/components/admin/upload-field";
import { publicAssetUrl } from "@/lib/assets";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { isSpotId } from "@/lib/lobby/spots";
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
    <section
      aria-labelledby={id}
      className="grid gap-4 border-t pt-6 xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-8"
    >
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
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
  const [car, models, media, hall] = await Promise.all([
    supabase
      .from("cars")
      .select(
        "id, model_id, slug, vin, year, price, condition, fuel_type, mileage_km, description, is_published, model_license, model_author, model_source_url, model_downloaded_at, glb_url, thumbnail_url, car_specs(*)",
      )
      .eq("id", carId.data)
      .maybeSingle(),
    supabase.from("car_models").select("id, name, brands(name)").order("name"),
    supabase
      .from("car_media")
      .select("id, type, url, alt, credit, license, source_url")
      .eq("car_id", carId.data)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("showroom_slots")
      .select("spot, car_id, cars(slug, car_models(name, brands(name)))"),
  ]);
  if (car.error) throw new Error(`cars query failed: ${car.error.message}`);
  if (models.error)
    throw new Error(`car_models query failed: ${models.error.message}`);
  if (hall.error)
    throw new Error(`showroom_slots query failed: ${hall.error.message}`);
  if (media.error)
    throw new Error(`car_media query failed: ${media.error.message}`);
  if (!car.data) notFound();
  const c = car.data;
  const mediaItems: MediaItem[] = media.data.map((m) => ({
    id: m.id,
    type: m.type,
    src: publicAssetUrl("car-media", m.url),
    alt: toI18nText(m.alt),
    credit: m.credit,
    license: m.license,
    sourceUrl: m.source_url,
  }));
  const hasLicense = !!(
    c.model_license &&
    c.model_author &&
    c.model_source_url
  );
  const carModel = models.data.find((m) => m.id === c.model_id);
  // The 3D preview's title; the slug when the model is out of reach.
  const carName = carModel
    ? `${carModel.brands?.name ?? ""} ${carModel.name}`.trim()
    : c.slug;
  const specs = c.car_specs;
  const places = (hall.data ?? []).flatMap(({ spot, car_id, cars }) =>
    isSpotId(spot)
      ? [
          {
            spot,
            carId: car_id,
            name: cars?.car_models
              ? `${cars.car_models.brands?.name ?? ""} ${cars.car_models.name}`.trim()
              : (cars?.slug ?? ""),
          },
        ]
      : [],
  );

  return (
    <>
      <BackLink href="/admin/cars">{t("edit.back")}</BackLink>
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
        <p className="text-muted-foreground text-sm">
          {c.thumbnail_url
            ? t("mediaSection.hasCover")
            : t("mediaSection.noCover")}
        </p>
        <UploadField
          carId={c.id}
          kind="cover"
          accept="image/jpeg,image/webp,.jpg,.jpeg,.webp"
        />
        <UploadField
          carId={c.id}
          kind="image"
          accept="image/jpeg,image/webp,.jpg,.jpeg,.webp"
        />
        <UploadField
          carId={c.id}
          kind="panorama"
          accept="image/jpeg,image/webp,.jpg,.jpeg,.webp"
        />
        <UploadField carId={c.id} kind="video" accept="video/mp4,.mp4" />
        <h3 className="font-medium">{t("mediaList.title")}</h3>
        <MediaList items={mediaItems} />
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

      <Section id="car-model3d" title={t("edit.model3d")}>
        <p className="text-muted-foreground text-sm">
          {c.glb_url ? t("model.has") : t("model.none")}
        </p>
        {c.glb_url ? (
          <div className="flex flex-wrap items-center gap-4">
            <Car3dButton
              glbUrl={publicAssetUrl("car-models", c.glb_url)}
              name={carName}
              label={t("model.preview3d")}
            />
            <a
              href={publicAssetUrl("car-models", c.glb_url)}
              target="_blank"
              rel="noreferrer"
              className="w-fit text-sm underline"
            >
              {t("model.open")}
            </a>
          </div>
        ) : null}
        <UploadField
          carId={c.id}
          kind="model"
          accept=".glb,model/gltf-binary"
          hasLicense={hasLicense}
        />
      </Section>

      <Section id="car-slot" title={t("edit.slot")}>
        <SpotForm carId={c.id} places={places} />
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
