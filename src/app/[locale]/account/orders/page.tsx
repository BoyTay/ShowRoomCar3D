import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/orders/format";
import { listMyOrders, orderCarName } from "@/lib/orders/queries";
import { orderCode, shownStatus } from "@/lib/orders/state";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/account/orders">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Orders" });
  return { title: t("title") };
}

async function MyOrders() {
  const [t, locale, user] = await Promise.all([
    getTranslations("Orders"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
  ]);
  // The account layout already redirected signed-out visitors.
  if (!user) return null;
  const orders = await listMyOrders(user.id);
  const now = new Date();

  if (orders.length === 0) {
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
    <ul className="max-w-3xl divide-y border-y">
      {orders.map((order) => (
        <li
          key={order.id}
          className="has-[a:focus-visible]:outline-foreground relative flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4 has-[a:focus-visible]:outline-2"
        >
          <div className="min-w-0">
            <Link
              href={`/account/orders/${order.id}`}
              className="text-lg font-semibold after:absolute after:inset-0 focus-visible:outline-none"
            >
              {orderCarName(order) ?? t("hiddenCar")}
            </Link>
            <p className="text-muted-foreground text-[0.9375rem]">
              {t("placed", {
                code: orderCode(order.id),
                time: formatDateTime(order.created_at, locale),
              })}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-medium tabular-nums">
              {formatMoney(order.deposit_amount, "VND", locale)}
            </span>
            <OrderStatusBadge status={shownStatus(order, now)} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function OrdersPage() {
  const t = await getTranslations("Orders");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Suspense fallback={<Skeleton className="h-40 max-w-3xl" />}>
        <MyOrders />
      </Suspense>
    </main>
  );
}
