import { IconMapPinFilled } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import Image from "next/image";
import { Suspense } from "react";
import { RateCredit } from "@/components/catalog/rate-credit";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { CONTACT_ID, SHOWROOM } from "@/lib/showroom";
import showroomMap from "@/assets/showroom-map.webp";

const LINK = "flex min-h-11 items-center hover:underline";
const TERM = "text-muted-foreground flex min-h-11 items-center";

/** Where the showroom is and how to reach it. The admin area does without. */
async function Visit() {
  const t = await getTranslations("Footer");
  return (
    <div className="mb-9 grid gap-x-14 gap-y-8 group-has-data-[area=admin]/site:hidden lg:mb-12 lg:grid-cols-[minmax(0,1.55fr)_minmax(20rem,1fr)]">
      {/* A picture, not a live map: no other company's script or cookies.
          content-visibility: on a slow line browsers fetch even lazy images from
          far below the screen, and this one then competes with the car photos. */}
      <figure className="bg-muted relative min-h-72 overflow-hidden rounded-sm [content-visibility:auto] lg:min-h-100">
        <Image
          src={showroomMap}
          alt={t("mapAlt")}
          fill
          unoptimized
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="object-cover"
        />
        <IconMapPinFilled
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 size-11 -translate-x-1/2 -translate-y-[92%] drop-shadow-lg"
        />
        <figcaption className="bg-background/85 text-muted-foreground absolute right-0 bottom-0 px-2.5 py-1 text-xs">
          {t.rich("mapCredit", {
            link: (chunks) => (
              <a
                href="https://www.openstreetmap.org/copyright"
                className="underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {chunks}
              </a>
            ),
          })}
        </figcaption>
      </figure>
      <address className="not-italic">
        <h2 className="text-2xl">{t("visit")}</h2>
        <dl className="mt-4 mb-5 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-6 text-[0.9375rem]">
          <dt className={TERM}>{t("address")}</dt>
          <dd className="py-2.5">{t("addressText")}</dd>
          <dt className={TERM}>{t("phone")}</dt>
          <dd>
            <a href={`tel:${SHOWROOM.phone}`} className={LINK}>
              {SHOWROOM.phoneShown}
            </a>
          </dd>
          <dt className={TERM}>{t("email")}</dt>
          <dd>
            <a
              href={`mailto:${SHOWROOM.email}`}
              className={`${LINK} [overflow-wrap:anywhere]`}
            >
              {SHOWROOM.email}
            </a>
          </dd>
          <dt className={TERM}>{t("hours")}</dt>
          <dd className="py-2.5">{t("hoursText")}</dd>
        </dl>
        <div className="flex flex-wrap gap-3">
          <a
            href={SHOWROOM.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ size: "lg" })}
          >
            {t("directions")}
          </a>
          <a
            href={`mailto:${SHOWROOM.email}`}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            {t("sendEmail")}
          </a>
        </div>
      </address>
    </div>
  );
}

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  return (
    <footer
      id={CONTACT_ID}
      className="bg-card mt-auto scroll-mt-(--header-height)"
    >
      <div className="mx-auto w-full max-w-[85rem] px-5 pt-10 pb-7 lg:px-10 lg:pt-16">
        <Visit />
        <div className="flex flex-wrap items-center justify-between gap-x-7 text-[0.9375rem]">
          <p className="text-muted-foreground py-2.5 text-sm">
            {t("disclaimer")}
          </p>
          <nav aria-label={t("legal")} className="flex flex-wrap gap-x-6">
            <Link href="/terms" className={LINK}>
              {t("terms")}
            </Link>
            <Link href="/privacy" className={LINK}>
              {t("privacy")}
            </Link>
          </nav>
        </div>
        <Suspense>
          <RateCredit />
        </Suspense>
      </div>
    </footer>
  );
}
