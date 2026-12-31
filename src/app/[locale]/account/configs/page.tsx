import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { Suspense } from "react";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { RemoveConfig } from "@/components/configs/remove-config";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { getCurrentUser } from "@/lib/auth/current-user";
import { toRoomOptions, tryModelOptions } from "@/lib/catalog/options";
import {
  MAX_SAVED,
  priceWith,
  readSaved,
  savedOptions,
  savedQuery,
} from "@/lib/configurator/saved";
import { formatMoney } from "@/lib/money";
import { createServerSupabase } from "@/lib/supabase/server";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/configs">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Configs" });
  return { title: t("title") };
}

/** The customer's own, newest first. Staff may read all of them, hence the filter. */
async function listMyConfigs(userId: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("saved_configs")
    .select(
      "id, options_json, total_price, created_at, car:cars(slug, year, price, status, is_published, thumbnail_url, glb_url, model_id, model:car_models(name, brand:brands(name)))",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_SAVED);
  if (error) throw new Error("saved configs read failed", { cause: error });
  return data;
}

type Row = Awaited<ReturnType<typeof listMyConfigs>>[number];

async function ConfigRow({ row, locale }: { row: Row; locale: Locale }) {
  const t = await getTranslations("Configs");
  const car = row.car?.is_published ? row.car : null;
  const savedOn = new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "medium",
  }).format(new Date(row.created_at));

  if (!car) {
    return (
      <li className="flex items-center justify-between gap-6 py-5">
        <div>
          <p className="text-lg font-semibold">{t("hiddenCar")}</p>
          <p className="text-muted-foreground text-sm">
            {t("savedOn", { date: savedOn })}
          </p>
        </div>
        <RemoveConfig id={row.id} what={t("hiddenCar")} />
      </li>
    );
  }

  const options = toRoomOptions(await tryModelOptions(car.model_id), locale);
  const saved = readSaved(row.options_json);
  const { chosen, gone } = saved
    ? savedOptions(saved, options)
    : { chosen: [], gone: true };
  const query = saved ? savedQuery(saved, options) : "";
  const name =
    `${car.model?.brand?.name ?? ""} ${car.model?.name ?? ""} ${car.year}`.trim();
  const what = [name, ...chosen.map((o) => o.name)].join(", ");
  const price = priceWith(Number(car.price), chosen);
  const before = Number(row.total_price);

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-4 py-5">
      <Image
        src={
          car.thumbnail_url
            ? publicAssetUrl("car-media", car.thumbnail_url)
            : "/placeholder-car.svg"
        }
        alt=""
        width={640}
        height={360}
        unoptimized
        className="bg-card aspect-video w-full rounded-sm object-cover sm:w-52"
      />
      <div className="flex min-w-0 flex-1 basis-64 flex-col items-start gap-1.5">
        <h2 className="text-lg leading-snug font-semibold">
          <Link
            href={`/cars/${car.slug}`}
            className="underline-offset-4 hover:underline"
          >
            {name}
          </Link>
        </h2>
        {chosen.length > 0 ? (
          <ul
            aria-label={t("options")}
            className="flex flex-wrap gap-x-4 gap-y-1 text-[0.9375rem]"
          >
            {chosen.map((option) => (
              <li key={option.id} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: option.hex ?? "#6b6e75" }}
                  className="border-foreground/25 size-4 rounded-full border"
                />
                {option.name}
              </li>
            ))}
          </ul>
        ) : null}
        <Price vnd={price} />
        <StatusBadge status={car.status} />
        {gone ? (
          <p className="text-warning text-sm">{t("gone")}</p>
        ) : price !== before ? (
          <p className="text-muted-foreground text-sm">
            {t("priceThen", { amount: formatMoney(before, "VND", locale) })}
          </p>
        ) : null}
        <p className="text-muted-foreground text-sm">
          {t("savedOn", { date: savedOn })}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {car.glb_url ? (
          <Link
            href={`/cars/${car.slug}/3d${query ? `?${query}` : ""}`}
            aria-label={t("openNamed", { what })}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("open")}
          </Link>
        ) : null}
        <RemoveConfig id={row.id} what={what} />
      </div>
    </li>
  );
}

async function MyConfigs() {
  const [t, locale, user] = await Promise.all([
    getTranslations("Configs"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const rows = await listMyConfigs(user.id);
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border p-6 sm:p-8">
        <div>
          <p className="font-medium">{t("empty")}</p>
          <p className="text-muted-foreground mt-1">{t("emptyHint")}</p>
        </div>
        <Link href="/cars" className={buttonVariants()}>
          {t("browse")}
        </Link>
      </div>
    );
  }
  return (
    <ul className="max-w-5xl divide-y border-y">
      {rows.map((row) => (
        <ConfigRow key={row.id} row={row} locale={locale} />
      ))}
    </ul>
  );
}

export default async function ConfigsPage() {
  const t = await getTranslations("Configs");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<Skeleton className="h-40 max-w-5xl" />}>
        <MyConfigs />
      </Suspense>
    </main>
  );
}
