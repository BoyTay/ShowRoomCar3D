import Image from "next/image";
import { Suspense } from "react";
import { FavoriteButton } from "@/components/catalog/favorite-button";
import { Price } from "@/components/catalog/price";
import { StatusBadge } from "@/components/catalog/status-badge";
import { Link } from "@/i18n/navigation";
import { publicAssetUrl } from "@/lib/assets";
import type { CarCard as CarCardData } from "@/lib/catalog/queries";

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
>;

/**
 * Listing card, reused by /cars and /account/favorites. The whole card is one
 * link (stretched); the favourite heart sits above it (`relative z-10`).
 */
export function CarCard({
  car,
  favorited = false,
}: {
  car: CarCardFields;
  favorited?: boolean;
}) {
  const name = `${car.brand_name} ${car.model_name}`;
  const src = car.thumbnail_url
    ? publicAssetUrl("car-media", car.thumbnail_url)
    : PLACEHOLDER;

  return (
    <article className="bg-card ring-foreground/10 focus-within:ring-ring relative flex flex-col overflow-hidden rounded-xl ring-1 transition-shadow hover:shadow-md">
      <Image
        src={src}
        alt=""
        width={640}
        height={400}
        unoptimized
        className="aspect-[8/5] w-full object-cover"
      />
      <div className="absolute top-2 right-2 z-10">
        <FavoriteButton carId={car.id} favorited={favorited} name={name} />
      </div>
      <div className="flex flex-col gap-2 p-4">
        <h2 className="text-base leading-snug font-medium">
          <Link
            href={`/cars/${car.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          >
            {name}
            <span className="text-muted-foreground font-normal">
              {" "}
              · {car.year}
            </span>
          </Link>
        </h2>
        <div className="flex items-center justify-between gap-2">
          <Suspense fallback={<span className="font-semibold">…</span>}>
            <Price vnd={car.price} />
          </Suspense>
          <StatusBadge status={car.status} />
        </div>
      </div>
    </article>
  );
}
