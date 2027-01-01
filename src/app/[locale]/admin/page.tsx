import {
  IconCalendarEvent,
  IconChevronRight,
  IconLayoutGrid,
  IconMessageCircle,
  IconMessages,
  IconReceipt2,
  IconReceiptRefund,
  IconUserMinus,
} from "@tabler/icons-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHead } from "@/components/admin/parts";
import { Thumb } from "@/components/admin/thumb";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { countOrders } from "@/lib/admin/orders";
import { listErasureRequests } from "@/lib/admin/erasure";
import { readStock } from "@/lib/admin/read-stock";
import { lacks } from "@/lib/admin/stock";
import { countBookings } from "@/lib/bookings/queries";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { countChats } from "@/lib/chat/queries";
import { countInquiries } from "@/lib/inquiries/queries";
import { SPOT_IDS } from "@/lib/lobby/spots";

/** Rows at most in each list; the rest are on the cars page. */
const TODO = 6;
const LIKED = 5;

const PANEL = "overflow-hidden rounded-lg border";
const PANEL_HEAD =
  "flex min-h-14 flex-wrap items-center justify-between gap-x-4 border-b px-4";

async function Overview() {
  const [user, t, tHall, format] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin.home"),
    getTranslations("AdminHall"),
    getFormatter(),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const [cars, orders, bookings, inquiries, chats, erasures] =
    await Promise.all([
      readStock(),
      countOrders(),
      countBookings(),
      countInquiries(),
      countChats("open"),
      // Only an admin can do it, on a page only they can open.
      hasRole(user.role, "admin") ? listErasureRequests() : [],
    ]);

  const shown = cars.filter((c) => c.published).length;
  const worth = cars.reduce((sum, c) => sum + c.price, 0) / 1e9;
  const likes = cars.reduce((sum, c) => sum + c.likes, 0);
  const figures = [
    { label: t("total"), value: cars.length },
    {
      label: t("published"),
      value: shown,
      note: t("ofTotal", { total: cars.length }),
    },
    {
      label: t("worth"),
      value: format.number(worth, { maximumFractionDigits: 1 }),
      note: t("billion"),
    },
    { label: t("likes"), value: likes },
  ];

  const unfinished = cars.filter((c) => lacks(c).length > 0 || !c.published);
  const placed = cars.filter((c) => c.spot).length;
  const free = SPOT_IDS.length - placed;
  const homeless = cars.length - placed;
  const hallTask = free > 0 && homeless > 0;
  const orderTasks = [
    {
      count: orders.refund,
      href: "/admin/orders?show=refund",
      icon: <IconReceiptRefund />,
      title: t("refunds", { count: orders.refund }),
      text: t("refundsText"),
    },
    {
      count: orders.paid,
      href: "/admin/orders?show=paid",
      icon: <IconReceipt2 />,
      title: t("paidOrders", { count: orders.paid }),
      text: t("paidOrdersText"),
    },
    {
      count: bookings.pending,
      href: "/admin/bookings?show=pending",
      icon: <IconCalendarEvent />,
      title: t("bookings", { count: bookings.pending }),
      text: t("bookingsText"),
    },
    {
      count: inquiries.new,
      href: "/admin/inquiries",
      icon: <IconMessageCircle />,
      title: t("inquiries", { count: inquiries.new }),
      text: t("inquiriesText"),
    },
    {
      count: chats,
      href: "/admin/chats",
      icon: <IconMessages />,
      title: t("chats", { count: chats }),
      text: t("chatsText"),
    },
    {
      count: erasures.length,
      href: "/admin/users",
      icon: <IconUserMinus />,
      title: t("erasures", { count: erasures.length }),
      text: t("erasuresText"),
    },
  ].filter(({ count }) => count > 0);
  const tasks = unfinished.length + (hallTask ? 1 : 0) + orderTasks.length;

  const liked = cars
    .filter((c) => c.likes > 0)
    .toSorted((a, b) => b.likes - a.likes)
    .slice(0, LIKED);
  const most = liked[0]?.likes ?? 1;

  const row =
    "hover:bg-muted/60 group flex min-h-18 items-center gap-3.5 px-4 py-3 outline-offset-[-2px] transition-colors";
  const arrow = (
    <IconChevronRight
      aria-hidden="true"
      className="text-muted-foreground size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
    />
  );

  return (
    <>
      <PageHead title={t("title")}>
        {cars.length === 0
          ? t("noCars")
          : tasks > 0
            ? t("tasks", { count: tasks })
            : t("allDone")}
      </PageHead>

      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border lg:grid-cols-4">
        {figures.map(({ label, value, note }) => (
          <div
            key={label}
            className="flex flex-col-reverse justify-end gap-0.5 px-4 py-3.5 even:border-l max-lg:nth-[n+3]:border-t lg:px-5 lg:py-4 lg:not-first:border-l"
          >
            <dt className="text-muted-foreground text-[0.9375rem]">{label}</dt>
            <dd className="text-muted-foreground text-sm">
              <span className="font-heading text-foreground text-2xl font-semibold tabular-nums lg:text-[1.75rem]">
                {value}
              </span>{" "}
              {note}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section aria-labelledby="todo" className={PANEL}>
          <div className={PANEL_HEAD}>
            <h2 id="todo" className="text-lg">
              {t("todo")}
            </h2>
            {unfinished.length > 0 ? (
              <Link
                href="/admin/cars?show=missing"
                className="flex min-h-11 items-center text-[0.9375rem] underline underline-offset-4"
              >
                {t("seeMissing")}
              </Link>
            ) : null}
          </div>
          {tasks === 0 ? (
            <p className="text-muted-foreground px-4 py-10 text-center">
              {t(cars.length === 0 ? "noCars" : "allDone")}
            </p>
          ) : (
            <ul className="divide-y">
              {orderTasks.map(({ href, icon, title, text }) => (
                <li key={href}>
                  <Link href={href} className={row}>
                    <Thumb src={null} icon={icon} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{title}</span>
                      <span className="text-muted-foreground block text-[0.9375rem]">
                        {text}
                      </span>
                    </span>
                    {arrow}
                  </Link>
                </li>
              ))}
              {hallTask ? (
                <li>
                  <Link href="/admin/hall" className={row}>
                    <Thumb src={null} icon={<IconLayoutGrid />} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {t("hallFree", { count: free })}
                      </span>
                      <span className="text-muted-foreground block text-[0.9375rem]">
                        {t("hallWaiting", { count: homeless })}
                      </span>
                    </span>
                    {arrow}
                  </Link>
                </li>
              ) : null}
              {unfinished.slice(0, TODO).map((car) => {
                const missing = lacks(car);
                return (
                  <li key={car.id}>
                    <Link href={`/admin/cars/${car.id}`} className={row}>
                      <Thumb src={car.cover} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">
                          {missing.length === 2
                            ? t("noBoth")
                            : missing[0] === "cover"
                              ? t("noCover")
                              : missing[0] === "model"
                                ? t("noModel")
                                : t("isHidden")}
                        </span>
                        <span className="text-muted-foreground block truncate text-[0.9375rem]">
                          {car.name} {car.year}
                          {missing.length > 0 && !car.published
                            ? `, ${tHall("hidden")}`
                            : null}
                        </span>
                      </span>
                      {arrow}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {unfinished.length > TODO ? (
            <p className="text-muted-foreground border-t px-4 py-3 text-sm">
              {t("more", { count: unfinished.length - TODO })}
            </p>
          ) : null}
        </section>

        <section aria-labelledby="liked" className={PANEL}>
          <div className={PANEL_HEAD}>
            <h2 id="liked" className="text-lg">
              {t("liked")}
            </h2>
          </div>
          {liked.length === 0 ? (
            <p className="text-muted-foreground px-4 py-10 text-center">
              {t("noLikes")}
            </p>
          ) : (
            <ul className="grid gap-1 px-4 py-3">
              {liked.map((car) => (
                <li key={car.id} className="flex items-center gap-3.5 py-1.5">
                  <Thumb src={car.cover} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">{car.name}</span>
                      <span className="tabular-nums">
                        {car.likes}
                        <span className="sr-only"> {t("likesUnit")}</span>
                      </span>
                    </div>
                    <div
                      aria-hidden="true"
                      style={{ width: `${(car.likes / most) * 100}%` }}
                      className="bg-foreground mt-1.5 h-1.5 rounded-full"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <Skeleton className="h-14 w-72" />
      <Skeleton className="h-24 rounded-lg" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-80 rounded-lg" />
      </div>
    </>
  );
}

export default function AdminHomePage() {
  return (
    <main className="flex flex-col gap-6">
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </main>
  );
}
