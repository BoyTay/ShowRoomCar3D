import { useTranslations } from "next-intl";
import Image from "next/image";
import { Suspense, ViewTransition } from "react";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { Link } from "@/i18n/navigation";
import { publicAssetUrl } from "@/lib/assets";
import { carPhotoName } from "@/lib/catalog/photo-name";
import type { CarCard as CarCardData, CardSpecs } from "@/lib/catalog/queries";

const PLACEHOLDER = "/placeholder-car.svg";

/** The fields a card shows; a full `car_cards` row fits, and so does a lobby car mapped to it. */
export type CarCardFields = Pick<
  CarCardData,
  | "id"
  | "slug"
  | "brand_name"
  | "model_name"
  | "year"
  | "price"
  | "status"
  | "thumbnail_url"
> &
  Partial<Pick<CarCardData, "condition" | "mileage_km">>;

/**
 * Listing card, reused by the hall's grid, /cars and /account/favorites. The
 * whole card is one link (stretched); the favourite heart sits above it
 * (`relative z-10`). What is not known about the car is left out.
 */
export function CarCard({
  car,
  specs,
  favorited = false,
  first = false,
}: {
  car: CarCardFields;
  specs?: CardSpecs;
  favorited?: boolean;
  /** At the top of its page: load the photo at once, ahead of the others. */
  first?: boolean;
}) {
  const t = useTranslations("Cars.facts");
  const name = `${car.brand_name} ${car.model_name}`;
  const src = car.thumbnail_url
    ? publicAssetUrl("car-media", car.thumbnail_url)
    : PLACEHOLDER;
  const facts = [
    specs?.horsepower != null && t("horsepower", { value: specs.horsepower }),
    specs?.accel_0_100 != null && t("accel", { value: specs.accel_0_100 }),
    car.condition === "new" && t("new"),
    car.condition === "used" &&
      car.mileage_km != null &&
      t("mileage", { value: car.mileage_km }),
  ].filter((fact) => typeof fact === "string");

  return (
    <article className="car-card has-[h2_a:focus-visible]:outline-foreground relative grid grid-cols-[minmax(0,1fr)_auto] content-start gap-x-3 rounded-sm has-[h2_a:focus-visible]:outline-2 has-[h2_a:focus-visible]:outline-offset-6">
      <ViewTransition
        name={carPhotoName(car.slug)}
        share="photo"
        default="none"
      >
        <div className="car-photo col-span-2 mb-3.5 rounded-sm">
          <Image
            src={src}
            alt=""
            width={640}
            height={360}
            unoptimized
            loading={first ? "eager" : "lazy"}
            fetchPriority={first ? "high" : undefined}
            className="bg-card aspect-video w-full object-cover"
          />
        </div>
      </ViewTransition>
      <div className="flex min-w-0 flex-col items-start gap-1">
        <h2 className="text-lg leading-snug font-semibold">
          <Link
            href={`/cars/${car.slug}`}
            // With the car itself, not only the page around it: the photo can
            // then grow into the page at once.
            prefetch
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {name}{" "}
            <span className="text-muted-foreground font-normal">
              {car.year}
            </span>
          </Link>
        </h2>
        <Suspense fallback={<span className="font-semibold">…</span>}>
          <Price vnd={car.price} />
        </Suspense>
        <StatusBadge status={car.status} />
      </div>
      <div className="relative z-10">
        <FavoriteButton carId={car.id} favorited={favorited} name={name} />
      </div>
      {facts.length > 0 ? (
        <ul className="text-muted-foreground col-span-2 mt-2 flex flex-wrap gap-x-4.5 gap-y-0.5 text-[0.9375rem]">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
