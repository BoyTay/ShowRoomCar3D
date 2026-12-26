import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DepositSettings } from "@/components/admin/deposit-settings";
import { PageHead, Pager, Pill, Row, RowList } from "@/components/admin/parts";
import { Thumb } from "@/components/admin/thumb";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  countOrders,
  listOrders,
  ORDER_TABS,
  ORDERS_PAGE,
  type OrderTab,
} from "@/lib/admin/orders";
import { publicAssetUrl } from "@/lib/assets";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/orders/format";
import { getDepositSettings, orderCarName } from "@/lib/orders/queries";
import { orderCode, shownStatus } from "@/lib/orders/state";

type Param = string | string[] | undefined;
type Search = { show?: Param; page?: Param };
const one = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Orders({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, locale, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminOrders"),
    getLocale().then((l) => l as Locale),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const tab = ORDER_TABS.find((v) => v === one(params.show)) ?? "all";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);

  const [counts, orders, settings] = await Promise.all([
    countOrders(),
    listOrders(tab, page),
    hasRole(user.role, "admin") ? getDepositSettings() : null,
  ]);
  const now = new Date();
  const total = counts[tab];
  const pages = Math.max(1, Math.ceil(total / ORDERS_PAGE));
  const href = (to: { tab?: OrderTab; page?: number }) => {
    const show = to.tab ?? tab;
    return {
      pathname: "/admin/orders" as const,
      query: {
        ...(show === "all" ? {} : { show }),
        ...(to.page ? { page: String(to.page) } : {}),
      },
    };
  };

  return (
    <>
      <nav
        aria-label={t("tabs")}
        className="flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-lg border p-2"
      >
        {ORDER_TABS.map((key) => (
          <Link
            key={key}
            href={href({ tab: key })}
            aria-current={key === tab ? "true" : undefined}
            className="text-muted-foreground hover:text-foreground aria-[current]:bg-border aria-[current]:text-foreground flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3.5 text-[0.9375rem] font-medium whitespace-nowrap outline-offset-[-2px] transition-colors lg:h-10"
          >
            {t(`show.${key}`)}
            <span className="text-muted-foreground font-normal tabular-nums">
              {counts[key]}
            </span>
          </Link>
        ))}
      </nav>

      {orders.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border px-4 py-12 text-center">
          {total > 0 ? (
            <>
              {t("pageEmpty")}{" "}
              <Link
                href={href({ page: 1 })}
                className="underline underline-offset-4"
              >
                {t("firstPage")}
              </Link>
            </>
          ) : (
            t("empty")
          )}
        </p>
      ) : (
        <RowList>
          {orders.map((order) => {
            const cover = order.car?.thumbnail_url;
            return (
              <Row key={order.id}>
                <Thumb
                  src={cover ? publicAssetUrl("car-media", cover) : null}
                />
                <div className="min-w-0 flex-1 basis-52">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline lg:min-h-0"
                  >
                    {orderCarName(order) ?? order.car?.slug}
                  </Link>
                  <span className="text-muted-foreground block text-sm">
                    {orderCode(order.id)},{" "}
                    {formatDateTime(order.created_at, locale)}
                  </span>
                </div>
                <div className="min-w-0 basis-52 text-[0.9375rem] max-sm:basis-full">
                  <span className="block break-words">
                    {order.customer?.full_name || order.customer?.email}
                  </span>
                  <span className="text-muted-foreground block text-sm">
                    {order.customer?.phone}
                  </span>
                </div>
                <span className="font-medium whitespace-nowrap tabular-nums sm:w-36 sm:text-right">
                  {formatMoney(order.deposit_amount, "VND", locale)}
                </span>
                <span className="flex flex-wrap gap-1.5 max-sm:ml-auto sm:w-44 sm:justify-end">
                  {order.payments.some((p) => p.refund_due) ? (
                    <Pill tone="missing">{t("needsRefund")}</Pill>
                  ) : null}
                  <OrderStatusBadge status={shownStatus(order, now)} />
                </span>
              </Row>
            );
          })}
        </RowList>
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

      {settings ? (
        <DepositSettings
          percent={Math.round(settings.rate * 100)}
          minutes={settings.holdMinutes}
        />
      ) : null}
    </>
  );
}

export default async function AdminOrdersPage({
  searchParams,
}: PageProps<"/[locale]/admin/orders">) {
  const t = await getTranslations("AdminOrders");
  return (
    <main className="flex flex-col gap-6">
      <PageHead title={t("title")}>{t("intro")}</PageHead>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Orders searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
