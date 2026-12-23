import { IconAlertTriangle, IconCheck, IconPencil } from "@tabler/icons-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHead, Pager, Pill } from "@/components/admin/parts";
import { PublishSwitch } from "@/components/admin/publish-switch";
import { SortSelect } from "@/components/admin/sort-select";
import { Thumb } from "@/components/admin/thumb";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { readStock } from "@/lib/admin/read-stock";
import {
  filterStock,
  lacks,
  STOCK_SORTS,
  STOCK_TABS,
  type StockTab,
} from "@/lib/admin/stock";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { statusBadge } from "@/lib/catalog/status";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;
const COLUMNS = ["car", "price", "data", "published"] as const;
const VND = {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
} as const;

type Param = string | string[] | undefined;
type Search = { q?: Param; page?: Param; show?: Param; sort?: Param };
const one = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Cars({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, format, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCars"),
    getFormatter(),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  const q = one(params.q).trim().slice(0, 100);
  const tab = STOCK_TABS.find((v) => v === one(params.show)) ?? "all";
  const sort = STOCK_SORTS.find((v) => v === one(params.sort)) ?? "new";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);

  const { cars, counts } = filterStock(await readStock(), { q, tab, sort });
  const total = cars.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows = cars.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const href = (to: { tab?: StockTab; page?: number }) => {
    const show = to.tab ?? tab;
    return {
      pathname: "/admin/cars" as const,
      query: {
        ...(q ? { q } : {}),
        ...(show === "all" ? {} : { show }),
        ...(sort === "new" ? {} : { sort }),
        ...(to.page ? { page: String(to.page) } : {}),
      },
    };
  };

  return (
    <>
      <PageHead title={t("title")}>
        {q ? t("list.found", { q, count: counts.all }) : t("list.intro")}
        {q ? (
          <>
            {" "}
            <Link href="/admin/cars" className="underline underline-offset-4">
              {t("list.clear")}
            </Link>
          </>
        ) : null}
      </PageHead>

      <div className="overflow-hidden rounded-lg border">
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-b">
          <nav
            aria-label={t("list.tabs")}
            className="flex [scrollbar-width:none] gap-1 overflow-x-auto p-2"
          >
            {STOCK_TABS.map((key) => (
              <Link
                key={key}
                href={href({ tab: key })}
                aria-current={key === tab ? "true" : undefined}
                className="text-muted-foreground hover:text-foreground aria-[current]:bg-border aria-[current]:text-foreground flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3.5 text-[0.9375rem] font-medium whitespace-nowrap outline-offset-[-2px] transition-colors lg:h-10"
              >
                {t(`list.show.${key}`)}
                <span className="text-muted-foreground font-normal tabular-nums">
                  {counts[key]}
                </span>
              </Link>
            ))}
          </nav>
          <SortSelect value={sort} />
        </div>

        {rows.length === 0 ? (
          <p className="text-muted-foreground px-4 py-12 text-center">
            {total > 0 ? (
              <>
                {t("list.pageEmpty")}{" "}
                <Link
                  href={href({ page: 1 })}
                  className="underline underline-offset-4"
                >
                  {t("list.firstPage")}
                </Link>
              </>
            ) : (
              t("list.empty")
            )}
          </p>
        ) : (
          // Below the desktop width each row is a card. The roles are spelled
          // out because `display: grid` takes them off table parts.
          <table role="table" className="w-full text-left max-lg:block">
            <thead
              role="rowgroup"
              className="bg-muted text-muted-foreground text-sm max-lg:sr-only"
            >
              <tr role="row">
                {COLUMNS.map((key) => (
                  <th
                    key={key}
                    role="columnheader"
                    className="h-10 px-4 font-medium whitespace-nowrap"
                  >
                    {t(`list.${key}`)}
                  </th>
                ))}
                <th role="columnheader" className="px-4">
                  <span className="sr-only">{t("list.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-lg:block">
              {rows.map((car) => {
                const missing = lacks(car);
                const badge = statusBadge(car.status);
                const name = `${car.name} ${car.year}`;
                return (
                  <tr
                    key={car.id}
                    role="row"
                    className={cn(
                      "hover:bg-muted/50 border-t transition-colors first:border-t-0 lg:first:border-t",
                      "max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-2 max-lg:p-4",
                      "lg:[&>td]:px-4 lg:[&>td]:py-2.5",
                    )}
                  >
                    <td role="cell">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <Thumb src={car.cover} />
                        <div className="min-w-0">
                          <span className="block font-semibold">
                            {car.name}
                          </span>
                          <span className="text-muted-foreground block text-sm">
                            {car.year}, {t(`condition.${car.condition}`)}
                            {badge ? `, ${t(`sale.${badge}`)}` : null}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      role="cell"
                      className="font-medium whitespace-nowrap tabular-nums max-lg:row-start-2"
                    >
                      {format.number(car.price, VND)}
                    </td>
                    <td
                      role="cell"
                      className="max-lg:col-span-2 max-lg:row-start-3"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {missing.map((what) => (
                          <Pill key={what} tone="missing">
                            <IconAlertTriangle aria-hidden="true" />
                            {t(`list.lack.${what}`)}
                          </Pill>
                        ))}
                        {missing.length === 0 ? (
                          <Pill tone="good">
                            <IconCheck aria-hidden="true" />
                            {t("list.complete")}
                          </Pill>
                        ) : null}
                      </div>
                    </td>
                    <td
                      role="cell"
                      className="max-lg:row-start-2 max-lg:justify-self-end"
                    >
                      <PublishSwitch
                        carId={car.id}
                        name={name}
                        published={car.published}
                      />
                    </td>
                    <td
                      role="cell"
                      className="text-right max-lg:col-start-2 max-lg:row-start-1"
                    >
                      <Link
                        href={`/admin/cars/${car.id}`}
                        aria-label={t("list.editCar", { name })}
                        className={buttonVariants({
                          variant: "ghost",
                          size: "icon",
                        })}
                      >
                        <IconPencil aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {pages > 1 || page > 1 ? (
        <Pager
          label={t("list.pageOf", { page, pages, total })}
          prev={
            page > 1
              ? {
                  href: href({ page: Math.min(page - 1, pages) }),
                  label: t("list.prev"),
                }
              : null
          }
          next={
            page < pages
              ? { href: href({ page: page + 1 }), label: t("list.next") }
              : null
          }
        />
      ) : null}
    </>
  );
}

export default function AdminCarsPage({
  searchParams,
}: PageProps<"/[locale]/admin/cars">) {
  return (
    <main className="flex flex-col gap-6">
      <Suspense
        fallback={
          <>
            <Skeleton className="h-14 w-72" />
            <Skeleton className="h-96 rounded-lg" />
          </>
        }
      >
        <Cars searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
