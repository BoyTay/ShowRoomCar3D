import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { io } from "next/cache";
import { notFound, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ModelCredit } from "@/components/catalog/model-credit";
import { CarRoom, type RoomPricing } from "@/components/room/car-room";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { carStaticParams, loadAnyCar } from "@/lib/catalog/load-car";
import { tryModelOptions } from "@/lib/catalog/options";
import type { RoomOption } from "@/lib/configurator/options";
import { getCurrency } from "@/lib/currency";
import { pickLocale, toI18nText } from "@/lib/i18n-text";
import { preconnectModels } from "@/lib/preconnect-models";
import { getRequestRates } from "@/lib/rates/display";

// Same reads and caching as the car's detail page (see ../page.tsx): a published
// car is prerendered, a draft is read with the session, anything else is a
// "soft" 404 inside Suspense.

type Params = PageProps<"/[locale]/cars/[slug]/3d">["params"];

export function generateStaticParams() {
  return carStaticParams();
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [detail, t] = await Promise.all([
    loadAnyCar(slug),
    getTranslations({ locale, namespace: "Room" }),
  ]);
  if (!detail) return { title: t("fallbackTitle") };
  const { car, brand, model } = detail;
  return {
    title: t("title", { name: `${brand.name} ${model.name} ${car.year}` }),
    ...(car.is_published ? {} : { robots: { index: false, follow: false } }),
  };
}

/** See Connection in ../page.tsx: lets the draft read run at request time. */
async function Connection() {
  await connection();
  return null;
}

/** The visitor's currency and rates; VND only when they cannot be read. */
async function loadPricing(): Promise<RoomPricing> {
  try {
    // The rates read the clock (staleness check): keep this out of prerenders.
    await io();
    const [currency, { rates }] = await Promise.all([
      getCurrency(),
      getRequestRates(),
    ]);
    return { currency, rates };
  } catch (error) {
    unstable_rethrow(error);
    console.error("car room: pricing failed", error);
    return { currency: "VND", rates: {} };
  }
}

async function Room({ params }: { params: Params }) {
  const { slug } = await params;
  const detail = await loadAnyCar(slug);
  if (!detail) notFound();
  const { car, brand, model } = detail;
  const [t, locale, rows] = await Promise.all([
    getTranslations("Room"),
    getLocale().then((l) => l as Locale),
    tryModelOptions(model.id),
  ]);
  const name = `${brand.name} ${model.name}`;

  if (!car.glb_url) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight">{name}</h1>
        <p>{t("noModel")}</p>
        <Link href={`/cars/${car.slug}`} className="w-fit underline">
          {t("back")}
        </Link>
      </div>
    );
  }

  const options: RoomOption[] = rows.map((o) => ({
    id: o.id,
    type: o.type,
    materialKey: o.material_key,
    name: pickLocale(toI18nText(o.name), locale),
    priceDelta: Number(o.price_delta),
    hex: o.value_hex,
    isDefault: o.is_default,
  }));

  return (
    <>
      <CarRoom
        // Another car is another room: nothing chosen carries over.
        key={car.id}
        slug={car.slug}
        name={name}
        year={car.year}
        priceVnd={Number(car.price)}
        glbUrl={publicAssetUrl("car-models", car.glb_url)}
        options={options}
        pricing={loadPricing()}
      />
      <div className="mx-auto w-full max-w-6xl px-6 py-4">
        <ModelCredit car={car} />
      </div>
    </>
  );
}

export default async function CarRoomPage({
  params,
}: PageProps<"/[locale]/cars/[slug]/3d">) {
  preconnectModels();
  const t = await getTranslations("Room");
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense
        fallback={
          <p className="text-muted-foreground px-6 py-10">{t("loading")}</p>
        }
      >
        <Room params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <Connection />
      </Suspense>
    </main>
  );
}
