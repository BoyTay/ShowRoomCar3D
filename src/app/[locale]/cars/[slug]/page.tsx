import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { Car3dButton } from "@/components/catalog/car-3d-button";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Gallery, type GalleryItem } from "@/components/catalog/gallery";
import { ModelCredit } from "@/components/catalog/model-credit";
import { PanoramaViewer } from "@/components/catalog/panorama-viewer";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { getPublicCarDetail } from "@/lib/catalog/public";
import {
  getCarDetail,
  listPublishedCarSlugs,
  type CarDetail,
  type CarMedia,
} from "@/lib/catalog/queries";
import { canDeposit, statusBadge } from "@/lib/catalog/status";
import { pickLocale, type I18nText } from "@/lib/i18n-text";
import { formatMoney } from "@/lib/money";
import { createPublicSupabase } from "@/lib/supabase/public";
import { createServerSupabase } from "@/lib/supabase/server";

// Next 16 + cacheComponents. A published car comes from a cached, cookie-free
// read (getPublicCarDetail), so its content (hero, title, specs, description,
// gallery, credits) is part of the prerendered page and the hero <img> is in
// the first bytes of HTML. Only what depends on the visitor stays dynamic, each
// piece in its own <Suspense>: the display-currency price line (cookie) and the
// favourite heart (session).
//
// Unknown and hidden cars take the other path: the session-aware read runs
// (RLS decides; staff see drafts with a notice), then everyone else gets the
// "soft" 404 of decision 38: notFound() thrown inside Suspense, HTTP 200 +
// noindex, nothing leaked. That read uses cookies, so it stays request-time.

const PLACEHOLDER = "/placeholder-car.svg";

/** Detail pages prerendered at build time; the rest render on first visit. */
const PRERENDER_LIMIT = 200;

/** Used when the catalog is empty or unreachable at build time (see below). */
const BUILD_PLACEHOLDER_SLUG = "__placeholder__";

/**
 * Prerenders the newest published cars. Cache Components needs at least one
 * param, so an empty or unreachable catalog yields a placeholder slug: it is
 * not a car, so it takes the dynamic "not found" path.
 */
export async function generateStaticParams() {
  try {
    const slugs = await listPublishedCarSlugs(
      createPublicSupabase(),
      PRERENDER_LIMIT,
    );
    if (slugs.length > 0) return slugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error("generateStaticParams for cars failed", error);
  }
  return [{ slug: BUILD_PLACEHOLDER_SLUG }];
}

/** One DB round trip per request, shared by generateMetadata and the page. */
const loadCar = cache(async (slug: string) =>
  getCarDetail(await createServerSupabase(), slug),
);

/**
 * The cached public read. A failure is logged and treated as "not public", so
 * the session-aware path still gets a chance to render the page.
 */
const loadPublicCar = cache(async (slug: string) => {
  try {
    return await getPublicCarDetail(slug);
  } catch (error) {
    // Not Next's own prerender/dynamic signals: those must reach the framework.
    unstable_rethrow(error);
    console.error("getPublicCarDetail failed", error);
    return null;
  }
});

/** The car for this slug: the cached public one, else whatever the session may see. */
async function loadAnyCar(slug: string): Promise<CarDetail | null> {
  return (await loadPublicCar(slug)) ?? (await loadCar(slug));
}

const text = (value: unknown) => value as I18nText | null;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cars/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [detail, t] = await Promise.all([
    loadAnyCar(slug),
    getTranslations({ locale, namespace: "Car" }),
  ]);
  if (!detail) return { title: t("meta.fallbackTitle") };
  const { car, brand, model } = detail;
  return {
    title: `${brand.name} ${model.name} ${car.year}`,
    // Staff can open drafts; keep them out of search engines.
    ...(car.is_published ? {} : { robots: { index: false, follow: false } }),
  };
}

// A hidden or unknown slug is read with the session in generateMetadata (staff
// see drafts), which defers to request time. Mark the route dynamic on purpose
// so that is allowed; published cars still prerender from the cached read.
async function Connection() {
  await connection();
  return null;
}

type SpecRow = { label: string; value: string };

function SpecsTable({ rows, title }: { rows: SpecRow[]; title: string }) {
  return (
    <section aria-labelledby="specs-heading" className="flex flex-col gap-3">
      <h2 id="specs-heading" className="text-xl font-semibold">
        {title}
      </h2>
      <table className="w-full max-w-xl border-collapse text-sm">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b last:border-b-0">
              <th
                scope="row"
                className="text-muted-foreground py-2 pr-4 text-left font-normal"
              >
                {row.label}
              </th>
              <td className="py-2 font-medium">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** The price as stored (VND), shown until the visitor's currency choice is known. */
function PriceFallback({ vnd, locale }: { vnd: number; locale: Locale }) {
  return (
    <span className="inline-flex flex-col">
      <span className="font-semibold">{formatMoney(vnd, "VND", locale)}</span>
    </span>
  );
}

/** Same footprint as the heart (Button size="icon") while the session is read. */
function FavoritePlaceholder() {
  return <span className="inline-block size-8 shrink-0" aria-hidden />;
}

/** Reads the session, so it streams in on its own. */
async function Favorite({ carId, name }: { carId: string; name: string }) {
  const favoriteIds = await getFavoriteIds();
  return (
    <FavoriteButton
      carId={carId}
      favorited={favoriteIds.has(carId)}
      name={name}
    />
  );
}

async function CarDetailBody({
  params,
}: {
  params: PageProps<"/[locale]/cars/[slug]">["params"];
}) {
  const { slug } = await params;
  const detail = await loadAnyCar(slug);
  if (!detail) notFound();
  return <CarDetailContent detail={detail} />;
}

async function CarDetailContent({ detail }: { detail: CarDetail }) {
  const [t, tCars, locale] = await Promise.all([
    getTranslations("Car"),
    getTranslations("Cars"),
    getLocale().then((l) => l as Locale),
  ]);

  const { car, brand, model, specs, media } = detail;
  const name = `${brand.name} ${model.name}`;
  // Status and the deposit button come from the cached public read, so they can
  // lag by up to a minute. Order and deposit code must either expire the car's
  // `car-id:<id>` tag whenever it changes cars.status (the sync_car_status
  // trigger does so in the DB, outside any Server Action) or move this into a
  // dynamic <Suspense> hole. The deposit check itself must stay authoritative
  // on the server.
  const status = statusBadge(car.status);
  const depositOpen = canDeposit(car);

  const images = media.filter((m) => m.type === "image");
  const videos = media.filter((m) => m.type === "video");
  const panoramas = media.filter((m) => m.type === "panorama");
  // `media` is already sorted by sort_order; the first image is the hero.
  const hero = images[0];
  const glbUrl = car.glb_url ? publicAssetUrl("car-models", car.glb_url) : null;

  const altFor = (m: CarMedia, i: number) =>
    pickLocale(text(m.alt), locale) ||
    t("gallery.imageAlt", { name, index: i + 1 });

  const galleryItems: GalleryItem[] = images.map((m, i) => ({
    id: m.id,
    src: publicAssetUrl("car-media", m.url),
    alt: altFor(m, i),
    credit: m.credit,
    license: m.license,
  }));

  const description =
    pickLocale(text(car.description), locale) ||
    pickLocale(text(model.description), locale);

  const specRows = (
    [
      { label: t("specs.year"), value: String(car.year) },
      {
        label: t("specs.mileage"),
        value: t("specs.mileageValue", { value: car.mileage_km }),
      },
      {
        label: t("specs.fuel"),
        value: tCars(`filters.fuels.${car.fuel_type}`),
      },
      {
        label: t("specs.condition"),
        value: tCars(`filters.conditions.${car.condition}`),
      },
      specs?.horsepower != null && {
        label: t("specs.horsepower"),
        value: t("specs.horsepowerValue", { value: specs.horsepower }),
      },
      specs?.torque_nm != null && {
        label: t("specs.torque"),
        value: t("specs.torqueValue", { value: specs.torque_nm }),
      },
      specs?.top_speed_kmh != null && {
        label: t("specs.topSpeed"),
        value: t("specs.topSpeedValue", { value: specs.top_speed_kmh }),
      },
      specs?.accel_0_100 != null && {
        label: t("specs.accel"),
        value: t("specs.accelValue", { value: specs.accel_0_100 }),
      },
      specs?.transmission
        ? {
            label: t("specs.transmission"),
            value: specs.transmission,
          }
        : null,
    ] satisfies (SpecRow | false | null)[]
  ).filter((row): row is SpecRow => !!row);

  return (
    <>
      {car.is_published ? null : (
        <div
          role="status"
          className="rounded-xl border border-dashed border-amber-500 bg-amber-500/10 p-4 text-sm"
        >
          <p className="font-medium">{t("draft.title")}</p>
          <p>{t("draft.body")}</p>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <figure className="flex flex-col gap-2">
          <Image
            src={hero ? publicAssetUrl("car-media", hero.url) : PLACEHOLDER}
            alt={hero ? altFor(hero, 0) : t("heroPlaceholderAlt")}
            width={1280}
            height={800}
            unoptimized
            preload
            fetchPriority="high"
            className="aspect-[8/5] w-full rounded-xl object-cover"
          />
          {hero?.credit ? (
            <figcaption className="text-muted-foreground text-xs">
              {hero.license
                ? t("gallery.creditLicense", {
                    credit: hero.credit,
                    license: hero.license,
                  })
                : t("gallery.credit", { credit: hero.credit })}
            </figcaption>
          ) : null}
        </figure>

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              {name}
              <span className="text-muted-foreground font-normal">
                {" "}
                · {car.year}
              </span>
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xl">
              <Suspense
                fallback={<PriceFallback vnd={car.price} locale={locale} />}
              >
                <Price vnd={car.price} />
              </Suspense>
              <StatusBadge status={car.status} />
              {glbUrl ? <Car3dButton glbUrl={glbUrl} name={name} /> : null}
            </div>
          </div>

          {status ? (
            <p
              role="status"
              className="bg-muted rounded-lg px-4 py-3 text-sm font-medium"
            >
              {tCars(`status.${status}`)}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              {depositOpen ? (
                // GĐ4 wires the real deposit flow; until then the button is inert.
                <Button type="button" size="lg" disabled>
                  {t("deposit.button")}
                </Button>
              ) : null}
              {/* A draft (staff preview) cannot be favourited. */}
              {car.is_published ? (
                <Suspense fallback={<FavoritePlaceholder />}>
                  <Favorite carId={car.id} name={name} />
                </Suspense>
              ) : null}
            </div>
            <p className="text-muted-foreground text-sm">
              {depositOpen
                ? t("deposit.soon")
                : !car.is_published
                  ? t("deposit.unpublished")
                  : status
                    ? t(`statusBand.${status}`)
                    : null}
            </p>
          </div>

          <SpecsTable rows={specRows} title={t("specs.title")} />
        </div>
      </div>

      {description ? (
        <section className="flex max-w-3xl flex-col gap-2">
          <h2 className="text-xl font-semibold">{t("description")}</h2>
          <p className="whitespace-pre-line">{description}</p>
        </section>
      ) : null}

      {galleryItems.length > 1 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{t("gallery.title")}</h2>
          <Gallery items={galleryItems} />
        </section>
      ) : null}

      {videos.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{t("video.title")}</h2>
          {videos.map((v) => (
            <video
              key={v.id}
              controls
              preload="none"
              aria-label={t("video.label", { name })}
              src={publicAssetUrl("car-media", v.url)}
              className="w-full max-w-3xl rounded-xl"
            />
          ))}
        </section>
      ) : null}

      {panoramas.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">{t("panorama.title")}</h2>
          {panoramas.map((p, i) => (
            <PanoramaViewer
              key={p.id}
              src={publicAssetUrl("car-media", p.url)}
              alt={
                pickLocale(text(p.alt), locale) ||
                t("panorama.alt", { name, index: i + 1 })
              }
            />
          ))}
        </section>
      ) : null}

      <ModelCredit car={car} />
    </>
  );
}

export default async function CarDetailPage({
  params,
}: PageProps<"/[locale]/cars/[slug]">) {
  const t = await getTranslations("Car");
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-10">
      <Link href="/cars" className="text-sm underline">
        {t("back")}
      </Link>
      <Suspense
        fallback={<p className="text-muted-foreground">{t("loading")}</p>}
      >
        <CarDetailBody params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <Connection />
      </Suspense>
    </main>
  );
}
