import { IconExternalLink } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { CarEditor } from "@/components/admin/car-editor";
import { Car3dButton } from "@/components/catalog/car-3d-button";
import { MediaList, type MediaItem } from "@/components/admin/media-list";
import { MediaUpload } from "@/components/admin/media-upload";
import { BackLink } from "@/components/admin/parts";
import { PublishSwitch } from "@/components/admin/publish-switch";
import { UploadField } from "@/components/admin/upload-field";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { publicAssetUrl } from "@/lib/assets";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { isSpotId } from "@/lib/lobby/spots";
import { toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";

async function EditCar({ params }: { params: Promise<{ id: string }> }) {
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

  const description = toI18nText(c.description);
  const fullName = `${carName} ${c.year}`;

  return (
    <>
      <div className="flex flex-col gap-2">
        <BackLink href="/admin/cars">{t("edit.back")}</BackLink>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-tight">{fullName}</h1>
            <p className="text-muted-foreground mt-1 font-mono text-sm break-all">
              {c.slug}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <PublishSwitch
              carId={c.id}
              name={fullName}
              published={c.is_published}
            />
            {/* No prefetch: one of a hidden car stays behind as its page's
                first HTML, without the photo, after the car is shown. */}
            <Link
              href={`/cars/${c.slug}`}
              prefetch={false}
              target="_blank"
              className={buttonVariants({ variant: "outline" })}
            >
              <IconExternalLink aria-hidden="true" />
              {t("edit.view")}
            </Link>
          </div>
        </div>
      </div>

      <CarEditor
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
          description,
        }}
        models={models.data.map((m) => ({
          id: m.id,
          label: `${m.brands?.name ?? ""} ${m.name}`.trim(),
        }))}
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
        license={{
          modelLicense: c.model_license,
          modelAuthor: c.model_author,
          modelSourceUrl: c.model_source_url,
          modelDownloadedAt: c.model_downloaded_at,
        }}
        places={places}
        cover={
          c.thumbnail_url ? publicAssetUrl("car-media", c.thumbnail_url) : null
        }
        ready={{
          cover: !!c.thumbnail_url,
          description: !!description?.vi,
          model: !!c.glb_url,
        }}
        photos={
          <>
            <section
              aria-labelledby="car-media"
              className="flex flex-col gap-3"
            >
              <h2 id="car-media" className="text-lg font-semibold">
                {t("mediaList.title")}
              </h2>
              <MediaList items={mediaItems} />
            </section>
            <MediaUpload carId={c.id} hasCover={!!c.thumbnail_url} />
          </>
        }
        modelFile={
          <section
            aria-labelledby="car-model3d"
            className="flex flex-col gap-4"
          >
            <h2 id="car-model3d" className="text-lg font-semibold">
              {t("edit.model3d")}
            </h2>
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
                  className="w-fit text-sm underline underline-offset-4"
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
          </section>
        }
      />
    </>
  );
}

export default function AdminCarPage({
  params,
}: PageProps<"/[locale]/admin/cars/[id]">) {
  return (
    <main className="flex flex-1 flex-col gap-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-14 w-72" />
            <Skeleton className="h-96 rounded-lg" />
          </>
        }
      >
        <EditCar params={params} />
      </Suspense>
    </main>
  );
}
