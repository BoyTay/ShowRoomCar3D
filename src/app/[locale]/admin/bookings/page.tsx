import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookingActions } from "@/components/admin/booking-actions";
import {
  FilterTabs,
  PageHead,
  Pager,
  Row,
  RowList,
} from "@/components/admin/parts";
import { BookingStatusBadge } from "@/components/bookings/booking-status";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { dayKey, formatDay, formatHour } from "@/lib/bookings/format";
import {
  BOOKING_TABS,
  BOOKINGS_PAGE,
  type BookingTab,
  countBookings,
  listBookings,
  takenSlots,
} from "@/lib/bookings/queries";
import { isAhead, shownBooking, slotDays } from "@/lib/bookings/slots";
import { orderCarName } from "@/lib/orders/queries";

type Param = string | string[] | undefined;
type Search = { show?: Param; page?: Param };
const one = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Bookings({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, locale, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminBookings"),
    getLocale().then((l) => l as Locale),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const tab = BOOKING_TABS.find((v) => v === one(params.show)) ?? "upcoming";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);

  const [counts, bookings] = await Promise.all([
    countBookings(),
    listBookings(tab, page),
  ]);
  const now = new Date();
  const days = slotDays(now);
  const taken = await takenSlots([
    ...new Set(
      bookings.flatMap((b) => (isAhead(b, now) && b.car ? [b.car.id] : [])),
    ),
  ]);
  const byDay = Map.groupBy(bookings, (b) => dayKey(b.scheduled_at));

  const total = counts[tab];
  const pages = Math.max(1, Math.ceil(total / BOOKINGS_PAGE));
  const href = (to: { tab?: BookingTab; page?: number }) => {
    const show = to.tab ?? tab;
    return {
      pathname: "/admin/bookings" as const,
      query: {
        ...(show === "upcoming" ? {} : { show }),
        ...(to.page ? { page: String(to.page) } : {}),
      },
    };
  };

  return (
    <>
      <FilterTabs
        label={t("tabs")}
        items={BOOKING_TABS.map((key) => ({
          href: href({ tab: key }),
          text: t(`show.${key}`),
          count: counts[key],
          current: key === tab,
        }))}
      />
      {bookings.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border px-4 py-12 text-center">
          {total > 0 ? (
            <Link
              href={href({ page: 1 })}
              className="underline underline-offset-4"
            >
              {t("firstPage")}
            </Link>
          ) : (
            t(`empty.${tab}`)
          )}
        </p>
      ) : (
        [...byDay].map(([day, visits]) => (
          <section key={day} aria-labelledby={`day-${day}`}>
            <h2
              id={`day-${day}`}
              className="mb-2.5 text-lg first-letter:uppercase"
            >
              {formatDay(visits[0]!.scheduled_at, locale)}
            </h2>
            <RowList>
              {visits.map((booking) => {
                const name = orderCarName(booking) ?? booking.car?.slug ?? "";
                const who =
                  booking.customer?.full_name || booking.customer?.email || "";
                const hour = formatHour(booking.scheduled_at);
                const ahead = isAhead(booking, now);
                const started = new Date(booking.scheduled_at) <= now;
                return (
                  <Row key={booking.id}>
                    <span className="font-heading w-16 text-lg font-semibold tabular-nums">
                      {hour}
                    </span>
                    <div className="min-w-0 flex-1 basis-52">
                      {booking.car ? (
                        <Link
                          href={`/admin/cars/${booking.car.id}`}
                          className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline lg:min-h-0"
                        >
                          {name}
                        </Link>
                      ) : null}
                      <span className="block text-[0.9375rem] break-words">
                        {who}
                        {booking.phone ? (
                          <>
                            {", "}
                            <a
                              href={`tel:${booking.phone}`}
                              className="whitespace-nowrap underline underline-offset-4"
                            >
                              {booking.phone}
                            </a>
                          </>
                        ) : null}
                      </span>
                      {booking.customer_note ? (
                        <span className="text-muted-foreground block text-sm break-words">
                          {t("note", { note: booking.customer_note })}
                        </span>
                      ) : null}
                      {booking.staff_note ? (
                        <span className="text-muted-foreground block text-sm break-words">
                          {t("refusedFor", { reason: booking.staff_note })}
                        </span>
                      ) : null}
                    </div>
                    <BookingStatusBadge status={shownBooking(booking, now)} />
                    <BookingActions
                      id={booking.id}
                      what={`${who}, ${name}, ${hour} ${formatDay(booking.scheduled_at, locale)}`}
                      canConfirm={ahead && booking.status === "pending"}
                      canChange={ahead}
                      canComplete={started && booking.status === "confirmed"}
                      days={ahead ? days : []}
                      taken={
                        ahead && booking.car
                          ? (taken.get(booking.car.id) ?? [])
                          : []
                      }
                    />
                  </Row>
                );
              })}
            </RowList>
          </section>
        ))
      )}
      {pages > 1 || page > 1 ? (
        <Pager
          label={t("pageOf", { page, pages, total })}
          prev={
            page > 1
              ? {
                  href: href({ page: Math.min(page - 1, pages) }),
                  label: t("prev"),
                }
              : null
          }
          next={
            page < pages
              ? { href: href({ page: page + 1 }), label: t("next") }
              : null
          }
        />
      ) : null}
    </>
  );
}

export default async function AdminBookingsPage({
  searchParams,
}: PageProps<"/[locale]/admin/bookings">) {
  const t = await getTranslations("AdminBookings");
  return (
    <main className="flex flex-col gap-6">
      <PageHead title={t("title")}>{t("intro")}</PageHead>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Bookings searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
