import {
  IconChevronLeft,
  IconCube,
  IconMessageCircle,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import { carShareImage, shareMeta } from "@/lib/share";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, ViewTransition } from "react";
import { BuyDock } from "@/components/catalog/buy-dock";
import { CarGridSkeleton } from "@/components/catalog/car-grid-skeleton";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Gallery, type GalleryItem } from "@/components/catalog/gallery";
import { ModelCredit } from "@/components/catalog/model-credit";
import { LobbyGrid } from "@/components/lobby/lobby-grid";
import { PanoramaViewer } from "@/components/catalog/panorama-viewer";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { CompareToggle } from "@/components/compare/compare-toggle";
import { buttonVariants } from "@/components/ui/button";
import {
  TestDrive,
  TestDrivePlaceholder,
} from "@/components/bookings/test-drive";
import {
  Deposit,
  DepositClosed,
  DepositNote,
  MyHold,
} from "@/components/orders/deposit";
import { Notice } from "@/components/ui/notice";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { getFavoriteIds } from "@/lib/catalog/favorites";
import { carStaticParams, loadAnyCar } from "@/lib/catalog/load-car";
import { carPhotoName } from "@/lib/catalog/photo-name";
import type { CarDetail, CarMedia } from "@/lib/catalog/queries";
import { canDeposit, statusBadge } from "@/lib/catalog/status";
import { pickLocale, type I18nText } from "@/lib/i18n-text";
import { formatMoney } from "@/lib/money";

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

export function generateStaticParams() {
  return carStaticParams();
}

/** The element with the page's main actions; the phone dock stands in for it. */
const ACTIONS_ID = "car-actions";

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
  const title = `${brand.name} ${model.name} ${car.year}`;
  const description = t("meta.description", { name: title });
  return {
    title,
    description,
    // Staff can open drafts; keep them out of search engines.
    ...(car.is_published
      ? shareMeta({ title, description, image: carShareImage(locale, car) })
      : { robots: { index: false, follow: false } }),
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
  return (
    <span className="inline-block size-11 shrink-0 lg:size-10" aria-hidden />
  );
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
  // The status comes from the cached public read. Orders expire it when they
  // change it (expireCarStatus); an order that ran out in the database can
  // still show for up to a minute. The database decides who gets the car.
  const status = statusBadge(car.status);
  const depositOpen = canDeposit(car);

  const images = media.filter((m) => m.type === "image");
  const videos = media.filter((m) => m.type === "video");
  const panoramas = media.filter((m) => m.type === "panorama");
  // `media` is already sorted by sort_order; the first image is the hero.
  const hero = images[0];
  // The cover's 640 px copy sits next to it (see attachUpload). Phones get that
  // one whatever their pixel density, as the cards in the list already do: left
  // to srcset, a dense screen picks the 1280 px file and waits for it.
  const small = car.thumbnail_url;
  const coverSmall =
    hero && small === hero.url.replace(/\.\w+$/, "-640.webp")
      ? publicAssetUrl("car-media", small)
      : undefined;

  const altFor = (m: CarMedia, i: number) =>
    pickLocale(text(m.alt), locale) ||
    t("gallery.imageAlt", { name, index: i + 1 });

  const galleryItems: GalleryItem[] = images.map((m, i) => ({
    id: m.id,
    src: publicAssetUrl("car-media", m.url),
    thumb: i === 0 ? coverSmall : undefined,
    alt: altFor(m, i),
    credit: m.credit,
    license: m.license,
  }));

  const description =
    pickLocale(text(car.description), locale) ||
    pickLocale(text(model.description), locale);

  // The four figures people compare cars by, shown large; the rest is a table.
  const leadSpecs = [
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
  ].filter((row): row is SpecRow => !!row);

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
        <Notice tone="warning" role="status">
          <p className="font-medium">{t("draft.title")}</p>
          <p>{t("draft.body")}</p>
        </Notice>
      )}

      <div className="grid items-start gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-2.5">
          <figure className="flex flex-col gap-2 max-sm:-mx-5 max-sm:[&>figcaption]:px-5">
            {/* Not next/image: it cannot offer the small copy with `unoptimized`. */}
            <ViewTransition
              name={carPhotoName(car.slug)}
              share="photo"
              default="none"
            >
              <picture className="block">
                {coverSmall ? (
                  <source media="(max-width: 47.99rem)" srcSet={coverSmall} />
                ) : null}
                <img
                  src={
                    hero ? publicAssetUrl("car-media", hero.url) : PLACEHOLDER
                  }
                  alt={hero ? altFor(hero, 0) : t("heroPlaceholderAlt")}
                  width={1280}
                  height={720}
                  decoding="async"
                  fetchPriority="high"
                  className="bg-card aspect-video w-full object-cover sm:rounded-sm"
                />
              </picture>
            </ViewTransition>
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
          {galleryItems.length > 1 ? (
            <Suspense fallback={<div className="aspect-[64/9]" />}>
              <Gallery items={galleryItems} />
            </Suspense>
          ) : null}
        </div>

        <div className="flex flex-col gap-5 lg:sticky lg:top-24 lg:row-span-2">
          <h1 className="text-3xl leading-tight sm:text-4xl">
            {name}{" "}
            <span className="text-muted-foreground mt-1.5 block font-sans text-lg font-normal tracking-normal">
              {car.year},{" "}
              {tCars(`filters.conditions.${car.condition}`).toLocaleLowerCase(
                locale,
              )}
            </span>
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-2xl">
            <Suspense
              fallback={<PriceFallback vnd={car.price} locale={locale} />}
            >
              <Price vnd={car.price} />
            </Suspense>
            <StatusBadge status={car.status} />
          </div>
          <div id={ACTIONS_ID} className="flex flex-col gap-2.5">
            {car.glb_url ? (
              <Link
                href={`/cars/${car.slug}/3d`}
                transitionTypes={["room"]}
                className={buttonVariants({ size: "lg" })}
              >
                <IconCube aria-hidden />
                {t("view3d")}
              </Link>
            ) : null}
            <div className="flex items-center gap-2.5">
              {depositOpen ? (
                <Suspense fallback={<DepositClosed />}>
                  <Deposit
                    car={{ id: car.id, slug: car.slug, name, price: car.price }}
                  />
                </Suspense>
              ) : car.status === "holding" ? (
                <Suspense fallback={null}>
                  <MyHold carId={car.id} />
                </Suspense>
              ) : null}
              {/* A draft (staff preview) cannot be favourited. */}
              {car.is_published ? (
                <Suspense fallback={<FavoritePlaceholder />}>
                  <Favorite carId={car.id} name={name} />
                </Suspense>
              ) : null}
            </div>
            {car.is_published && car.status !== "sold" ? (
              <Suspense fallback={<TestDrivePlaceholder />}>
                <TestDrive car={{ id: car.id, slug: car.slug, name }} />
              </Suspense>
            ) : null}
            {car.is_published ? (
              // Its own boundary, though it waits for nothing: see below.
              <Suspense fallback={<div className="h-11 lg:h-9" />}>
                <div className="flex flex-wrap items-center gap-x-2">
                  <CompareToggle
                    slug={car.slug}
                    name={`${name} ${car.year}`}
                    link
                    className="pl-3"
                  />
                  <Link
                    href={`/contact?car=${car.slug}`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                  >
                    <IconMessageCircle aria-hidden="true" />
                    {t("ask")}
                  </Link>
                </div>
              </Suspense>
            ) : null}
            <p
              className="text-muted-foreground text-sm"
              role={status ? "status" : undefined}
            >
              {depositOpen ? (
                <Suspense fallback={<span className="invisible">…</span>}>
                  <DepositNote />
                </Suspense>
              ) : !car.is_published ? (
                t("deposit.unpublished")
              ) : status ? (
                t(`statusBand.${status}`)
              ) : null}
            </p>
          </div>
        </div>

        <Suspense fallback={<div className="h-36 sm:h-16" />}>
          {leadSpecs.length > 0 ? (
            <section aria-label={t("specs.lead")} className="lg:col-start-1">
              <dl className="grid grid-cols-2 gap-x-7 gap-y-5 sm:grid-cols-4">
                {leadSpecs.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col-reverse justify-end"
                  >
                    <dt className="text-muted-foreground text-[0.9375rem]">
                      {row.label}
                    </dt>
                    <dd className="font-heading text-2xl font-semibold">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </Suspense>
      </div>

      {/* Like the boundaries around the thumbnails and the key figures, this one
          waits for nothing. React holds back a boundary that takes the page over
          12.8 KB, whole: these keep the hero out of a big one. */}
      <Suspense fallback={null}>
        <div className="grid gap-x-16 gap-y-10 pt-8 sm:grid-cols-2">
          <SpecsTable rows={specRows} title={t("specs.title")} />
          <section className="flex flex-col gap-3">
            {description ? (
              <>
                <h2 className="text-xl">{t("description")}</h2>
                <p className="max-w-[68ch] whitespace-pre-line">
                  {description}
                </p>
              </>
            ) : null}
            <ModelCredit car={car} />
          </section>
        </div>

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
        {car.is_published ? (
          <section className="flex flex-col gap-6 pt-10">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <h2 className="text-2xl">{t("others.title")}</h2>
              <Link
                href="/cars"
                className={buttonVariants({ variant: "outline" })}
              >
                {t("others.all")}
              </Link>
            </div>
            <Suspense
              fallback={<CarGridSkeleton label={tCars("loading")} count={3} />}
            >
              <LobbyGrid cars={null} except={car.id} limit={3} />
            </Suspense>
          </section>
        ) : null}

        {car.glb_url ? (
          <BuyDock watch={ACTIONS_ID}>
            <p className="mr-auto font-semibold">
              {formatMoney(car.price, "VND", locale)}
            </p>
            <Link
              href={`/cars/${car.slug}/3d`}
              transitionTypes={["room"]}
              className={buttonVariants({ size: "lg" })}
            >
              {t("view3d")}
            </Link>
          </BuyDock>
        ) : null}
      </Suspense>
    </>
  );
}

export default async function CarDetailPage({
  params,
}: PageProps<"/[locale]/cars/[slug]">) {
  const t = await getTranslations("Car");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col gap-5 px-5 pt-3 pb-16 lg:px-10">
      <Link
        href="/cars"
        className="text-muted-foreground hover:text-foreground -ml-1 flex min-h-11 items-center gap-1.5 self-start text-[0.9375rem]"
      >
        <IconChevronLeft aria-hidden="true" className="size-5" />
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
