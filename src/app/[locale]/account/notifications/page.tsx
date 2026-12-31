import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { MarkSeen } from "@/components/notifications/mark-seen";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDay, formatHour } from "@/lib/bookings/format";
import { listMyNotifications } from "@/lib/notifications/queries";
import { formatDateTime } from "@/lib/orders/format";
import { orderCarName } from "@/lib/orders/queries";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/notifications">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Notifications" });
  return { title: t("title") };
}

async function MyNotifications() {
  const [t, tBookings, locale, user] = await Promise.all([
    getTranslations("Notifications"),
    getTranslations("Bookings"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const items = await listMyNotifications(user.id);
  const newest = items.find((item) => !item.read_at);

  if (items.length === 0)
    return (
      <div className="max-w-3xl rounded-lg border p-6 sm:p-8">
        <p className="font-medium">{t("empty")}</p>
        <p className="text-muted-foreground mt-1">{t("emptyHint")}</p>
      </div>
    );
  return (
    <>
      {newest ? <MarkSeen newest={newest.created_at} /> : null}
      <ul className="max-w-3xl divide-y border-y">
        {items.map(({ id, type, href, order, booking, ...item }) => {
          const subject = order ?? booking;
          const car = subject ? orderCarName(subject) : null;
          const time = booking
            ? tBookings("time", {
                from: formatHour(booking.scheduled_at),
                to: formatHour(booking.ends_at),
                day: formatDay(booking.scheduled_at, locale),
              })
            : null;
          return (
            <li key={id}>
              <Link
                href={href}
                className="group flex items-start justify-between gap-4 py-4"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="font-semibold underline-offset-4 group-hover:underline">
                      {t(`types.${type}`)}
                    </span>
                    {item.read_at ? null : (
                      <span className="bg-selected text-selected-foreground rounded-sm px-1.5 text-xs leading-5 font-semibold">
                        {t("new")}
                      </span>
                    )}
                  </span>
                  {car ? <span className="mt-1 block">{car}</span> : null}
                  {time ? (
                    <span className="text-muted-foreground block tabular-nums">
                      {time}
                    </span>
                  ) : null}
                </span>
                <time
                  dateTime={item.created_at}
                  className="text-muted-foreground shrink-0 text-sm leading-6 tabular-nums"
                >
                  {formatDateTime(item.created_at, locale)}
                </time>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default async function NotificationsPage() {
  const t = await getTranslations("Notifications");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<Skeleton className="h-40 max-w-3xl" />}>
        <MyNotifications />
      </Suspense>
    </main>
  );
}
