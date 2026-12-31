import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { CompareBar } from "@/components/compare/compare-bar";
import { AddLink, RemoveLink } from "@/components/compare/compare-links";
import { buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Notice } from "@/components/ui/notice";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { loadPublicCar } from "@/lib/catalog/load-car";
import type { CarDetail } from "@/lib/catalog/queries";
import { bestOf, compareHref, MAX_COMPARE, parseCompare } from "@/lib/compare";
import { formatMoney } from "@/lib/money";
import { shareMeta } from "@/lib/share";
import { cn } from "@/lib/utils";

// The address names the cars (?car=…&car=…), so a comparison can be sent to
// someone else. Only published cars, from the same cached read as their pages.

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compare">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Compare" });
  const title = t("title");
  const description = t("description");
  return {
    title,
    description,
    ...shareMeta({ title, description }),
    // Any mix of cars has an address: nothing for a search engine to list.
    robots: { index: false },
  };
}

type Row = {
  label: string;
  /** As text, to tell whether the cars differ; null: not known. */
  values: (string | null)[];
  best?: number[];
  render?: (index: number) => ReactNode;
};

const nameOf = ({ brand, model, car }: CarDetail) =>
  `${brand.name} ${model.name} ${car.year}`;

async function compareRows(cars: CarDetail[]): Promise<Row[]> {
  const [t, tSpecs, tCars, locale] = await Promise.all([
    getTranslations("Compare"),
    getTranslations("Car.specs"),
    getTranslations("Cars.filters"),
    getLocale().then((l) => l as Locale),
  ]);
  const figure = (
    label: string,
    pick: (specs: NonNullable<CarDetail["specs"]>) => number | null,
    text: (value: number) => string,
    better: "high" | "low",
  ): Row => {
    const numbers = cars.map(({ specs }) => (specs ? pick(specs) : null));
    return {
      label,
      values: numbers.map((n) => (n === null ? null : text(n))),
      best: bestOf(numbers, better),
    };
  };
  const fact = (label: string, text: (car: CarDetail) => string | null) => ({
    label,
    values: cars.map(text),
  });
  const rows: Row[] = [
    {
      label: t("price"),
      values: cars.map(({ car }) => formatMoney(car.price, "VND", locale)),
      render: (i) => {
        const { price, status } = cars[i]!.car;
        return (
          <span className="flex flex-col items-start gap-1.5">
            <Suspense fallback={formatMoney(price, "VND", locale)}>
              <Price vnd={price} />
            </Suspense>
            <StatusBadge status={status} />
          </span>
        );
      },
    },
    figure(
      tSpecs("horsepower"),
      (s) => s.horsepower,
      (value) => tSpecs("horsepowerValue", { value }),
      "high",
    ),
    figure(
      tSpecs("torque"),
      (s) => s.torque_nm,
      (value) => tSpecs("torqueValue", { value }),
      "high",
    ),
    figure(
      tSpecs("accel"),
      (s) => s.accel_0_100,
      (value) => tSpecs("accelValue", { value }),
      "low",
    ),
    figure(
      tSpecs("topSpeed"),
      (s) => s.top_speed_kmh,
      (value) => tSpecs("topSpeedValue", { value }),
      "high",
    ),
    fact(tSpecs("transmission"), ({ specs }) => specs?.transmission || null),
    fact(tSpecs("fuel"), ({ car }) => tCars(`fuels.${car.fuel_type}`)),
    fact(tCars("body"), ({ model }) => tCars(`bodyTypes.${model.body_type}`)),
    fact(tSpecs("year"), ({ car }) => String(car.year)),
    fact(tSpecs("condition"), ({ car }) =>
      tCars(`conditions.${car.condition}`),
    ),
    fact(tSpecs("mileage"), ({ car }) =>
      tSpecs("mileageValue", { value: car.mileage_km }),
    ),
  ];
  return rows.filter((row) => row.values.some((value) => value !== null));
}

async function CompareTable({ cars }: { cars: CarDetail[] }) {
  const [t, tCar, rows] = await Promise.all([
    getTranslations("Compare"),
    getTranslations("Car"),
    compareRows(cars),
  ]);
  const slugs = cars.map(({ car }) => car.slug);
  return (
    <div
      role="region"
      aria-label={t("table")}
      tabIndex={0}
      className="overflow-x-auto max-sm:-mx-5 max-sm:px-5"
    >
      <table className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-20 sm:w-44 lg:w-56" />
          {cars.map(({ car }) => (
            <col key={car.id} className="w-[8.4rem] sm:w-56 lg:w-auto" />
          ))}
        </colgroup>
        <thead>
          <tr className="align-top">
            <td />
            {cars.map((detail) => {
              const { car } = detail;
              const name = nameOf(detail);
              return (
                <th
                  key={car.id}
                  scope="col"
                  className="pb-4 pl-3 font-normal sm:pl-6"
                >
                  <div className="relative">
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
                      loading="eager"
                      className="bg-card aspect-video w-full rounded-sm object-cover"
                    />
                    <span className="absolute top-1.5 right-1.5">
                      <RemoveLink
                        slug={car.slug}
                        name={name}
                        href={compareHref(slugs.filter((s) => s !== car.slug))}
                      />
                    </span>
                  </div>
                  <Link
                    href={`/cars/${car.slug}`}
                    className="font-heading mt-3 block font-semibold underline-offset-4 hover:underline sm:text-lg"
                  >
                    {name}
                  </Link>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const same = cars.length > 1 && new Set(row.values).size === 1;
            return (
              <tr
                key={row.label}
                className={cn(
                  "border-t align-top",
                  same && "group-has-[input:checked]/compare:hidden",
                )}
              >
                <th
                  scope="row"
                  className="text-muted-foreground py-3 text-sm font-normal sm:text-base"
                >
                  {row.label}
                </th>
                {cars.map(({ car }, i) => {
                  const best = row.best?.includes(i);
                  return (
                    <td
                      key={car.id}
                      className="py-3 pl-3 max-sm:text-sm sm:pl-6"
                    >
                      {row.render?.(i) ?? (
                        <span className={cn(best && "font-semibold")}>
                          {row.values[i] ?? t("unknown")}
                        </span>
                      )}
                      {best ? (
                        <span className="text-selected block text-sm">
                          {t("best")}
                        </span>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          <tr className="border-t align-top">
            <td />
            {cars.map((detail) => {
              const { car } = detail;
              const name = nameOf(detail);
              return (
                <td key={car.id} className="py-4 pl-3 sm:pl-6">
                  <div className="flex flex-col items-start gap-2">
                    <Link
                      href={`/cars/${car.slug}`}
                      aria-label={t("detailsOf", { name })}
                      className={buttonVariants({
                        variant: "outline",
                        size: "sm",
                      })}
                    >
                      {t("details")}
                    </Link>
                    {car.glb_url ? (
                      <Link
                        href={`/cars/${car.slug}/3d`}
                        aria-label={t("view3dOf", { name })}
                        prefetch={false}
                        transitionTypes={["room"]}
                        className={buttonVariants({
                          variant: "ghost",
                          size: "sm",
                        })}
                      >
                        {tCar("view3d")}
                      </Link>
                    ) : null}
                  </div>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

async function Comparison({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/compare">["searchParams"];
}) {
  const [t, sp] = await Promise.all([getTranslations("Compare"), searchParams]);
  const slugs = parseCompare(sp.car);
  const found = await Promise.all(slugs.map((slug) => loadPublicCar(slug)));
  const cars = found.filter((detail) => detail !== null);
  const gone =
    cars.length < slugs.length ? (
      <Notice tone="warning" role="status">
        <p>{t("gone")}</p>
      </Notice>
    ) : null;

  if (cars.length === 0)
    return (
      <>
        {gone}
        <div className="flex flex-col items-start gap-3 py-10">
          <h2 className="text-xl">{t("empty")}</h2>
          <p className="text-muted-foreground">
            {t("emptyHint", { max: MAX_COMPARE })}
          </p>
          <Link href="/cars" className={buttonVariants({ size: "lg" })}>
            {t("browse")}
          </Link>
        </div>
        <CompareBar />
      </>
    );

  return (
    <div className="group/compare flex flex-col gap-6">
      {gone}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {cars.length > 1 ? (
          <label className="mr-auto flex min-h-11 cursor-pointer items-center gap-2.5">
            <Checkbox />
            {t("onlyDifferent")}
          </label>
        ) : (
          <p className="text-muted-foreground mr-auto">{t("oneMore")}</p>
        )}
        {cars.length < MAX_COMPARE ? (
          <AddLink
            cars={cars.map((detail) => ({
              slug: detail.car.slug,
              name: nameOf(detail),
            }))}
          />
        ) : null}
      </div>
      <CompareTable cars={cars} />
    </div>
  );
}

export default async function ComparePage({
  searchParams,
}: PageProps<"/[locale]/compare">) {
  const t = await getTranslations("Compare");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-1 flex-col gap-6 px-5 py-10 lg:px-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense
        fallback={<p className="text-muted-foreground">{t("loading")}</p>}
      >
        <Comparison searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
