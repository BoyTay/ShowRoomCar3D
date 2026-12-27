import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BookingStatusBadge } from "@/components/bookings/booking-status";
import { CancelBooking } from "@/components/bookings/cancel-booking";
import { buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDay, formatHour } from "@/lib/bookings/format";
import { listMyBookings } from "@/lib/bookings/queries";
import { isAhead, shownBooking } from "@/lib/bookings/slots";
import { orderCarName } from "@/lib/orders/queries";
import { SHOWROOM } from "@/lib/showroom";

type Props = PageProps<"/[locale]/account/bookings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Bookings" });
  return { title: t("title") };
}

async function MyBookings({ searchParams }: Pick<Props, "searchParams">) {
  const [t, locale, user, { booked }] = await Promise.all([
    getTranslations("Bookings"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
    searchParams,
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const bookings = await listMyBookings(user.id);
  const now = new Date();

  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-lg border p-6 sm:p-8">
        <p className="font-medium">{t("empty")}</p>
        <Link href="/cars" className={buttonVariants()}>
          {t("browse")}
        </Link>
      </div>
    );
  }
  return (
    <>
      {booked === "1" ? (
        <Notice tone="success" role="status" className="max-w-3xl">
          {t("booked", { phone: SHOWROOM.phoneShown })}
        </Notice>
      ) : null}
      <ul className="max-w-3xl divide-y border-y">
        {bookings.map((booking) => {
          const { car } = booking;
          const name = orderCarName(booking) ?? t("hiddenCar");
          const time = t("time", {
            from: formatHour(booking.scheduled_at),
            to: formatHour(booking.ends_at),
            day: formatDay(booking.scheduled_at, locale),
          });
          const status = shownBooking(booking, now);
          const why =
            status === "rejected"
              ? (booking.staff_note ??
                (car?.status === "sold" ? t("sold") : null))
              : null;
          return (
            <li
              key={booking.id}
              className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"
            >
              <div className="min-w-0">
                {car ? (
                  <Link
                    href={`/cars/${car.slug}`}
                    className="inline-flex min-h-11 items-center text-lg font-semibold underline-offset-4 hover:underline lg:min-h-0"
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="text-lg font-semibold">{name}</span>
                )}
                <p className="tabular-nums">{time}</p>
                {why ? (
                  <p className="text-muted-foreground text-[0.9375rem]">
                    {t("reason", { reason: why })}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-4">
                <BookingStatusBadge status={status} />
                {isAhead(booking, now) ? (
                  <CancelBooking
                    bookingId={booking.id}
                    what={`${name}, ${time}`}
                  />
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default async function BookingsPage({ searchParams }: Props) {
  const t = await getTranslations("Bookings");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<Skeleton className="h-40 max-w-3xl" />}>
        <MyBookings searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
