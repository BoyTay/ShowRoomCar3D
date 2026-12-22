import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { ilikeAnyFilter } from "@/lib/admin/ilike-filter";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { pageOrEmpty } from "@/lib/catalog/pagination";
import { canDeposit, statusBadge } from "@/lib/catalog/status";
import { createServerSupabase } from "@/lib/supabase/server";

const PAGE_SIZE = 20;
const VND = {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
} as const;

type Search = { q?: string | string[]; page?: string | string[] };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

async function Cars({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, format, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminCars"),
    getFormatter(),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  const q = one(params.q).trim().slice(0, 100);
  const page = Math.min(
    Math.max(1, Number.parseInt(one(params.page), 10) || 1),
    1000,
  );
  const from = (page - 1) * PAGE_SIZE;

  // Session client: staff see hidden cars too (RLS), so this lists every car.
  const supabase = await createServerSupabase();
  const filter = ilikeAnyFilter(["search_name"], q);
  const carsQuery = (head: boolean) => {
    const query = supabase
      .from("car_cards")
      .select(
        "id, slug, year, price, status, is_published, brand_name, model_name",
        { count: "exact", head },
      );
    return filter ? query.or(filter) : query;
  };
  // A stale ?page= beyond the last row gives an empty list with the real total.
  const { items: cards, total } = await pageOrEmpty(
    carsQuery(false)
      .order("created_at", { ascending: false })
      .order("slug")
      .range(from, from + PAGE_SIZE - 1),
    () => carsQuery(true),
  );

  // The card view has no model file or licence; fetch them for this page only.
  const { data: extras, error: extrasError } = await supabase
    .from("cars")
    .select("id, glb_url, model_license")
    .in(
      "id",
      cards.map((c) => c.id),
    );
  if (extrasError) throw new Error(`cars query failed: ${extrasError.message}`);
  const extraById = new Map(extras.map((e) => [e.id, e]));

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => ({
    pathname: "/admin/cars" as const,
    query: { ...(q ? { q } : {}), page: String(p) },
  });

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form className="flex max-w-md flex-1 items-end gap-2" role="search">
          <label className="flex flex-1 flex-col gap-1 text-sm">
            {t("list.searchLabel")}
            <Input name="q" defaultValue={q} type="search" maxLength={100} />
          </label>
          <Button type="submit" variant="outline">
            {t("list.search")}
          </Button>
        </form>
        <Link href="/admin/cars/new" className={buttonVariants()}>
          {t("list.add")}
        </Link>
      </div>

      {cards.length === 0 ? (
        <p className="text-muted-foreground">
          {total > 0 ? (
            <>
              {t("list.pageEmpty")}{" "}
              <Link href={pageHref(1)} className="underline">
                {t("list.firstPage")}
              </Link>
            </>
          ) : (
            t("list.empty")
          )}
        </p>
      ) : (
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground border-b">
              <tr>
                <th className="py-2 pr-4 font-medium">{t("list.car")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.price")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.published")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.sale")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.deposit")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.glb")}</th>
                <th className="py-2 pr-4 font-medium">{t("list.license")}</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">{t("list.manage")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {cards.map((car) => {
                const extra = extraById.get(car.id);
                const name = `${car.brand_name} ${car.model_name} ${car.year}`;
                return (
                  <tr key={car.id} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-medium">{name}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {format.number(car.price, VND)}
                    </td>
                    <td className="py-2 pr-4">
                      {car.is_published
                        ? t("published.yes")
                        : t("published.no")}
                    </td>
                    <td className="py-2 pr-4">
                      {t(`sale.${statusBadge(car.status) ?? "available"}`)}
                    </td>
                    <td className="py-2 pr-4">
                      {canDeposit(car) ? t("list.yes") : t("list.no")}
                    </td>
                    <td className="py-2 pr-4">
                      {extra?.glb_url ? t("list.glbYes") : t("list.glbNo")}
                    </td>
                    <td className="py-2 pr-4">
                      {extra?.model_license ?? t("list.noLicense")}
                    </td>
                    <td className="py-2">
                      <Link
                        href={`/admin/cars/${car.id}`}
                        className="underline"
                      >
                        {t("list.manage")}
                        <span className="sr-only"> {name}</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <nav className="flex items-center gap-4 text-sm">
        {page > 1 ? (
          <Link href={pageHref(page - 1)} className="underline">
            {t("list.prev")}
          </Link>
        ) : null}
        <span className="text-muted-foreground">
          {t("list.pageOf", { page, pages, total })}
        </span>
        {page < pages ? (
          <Link href={pageHref(page + 1)} className="underline">
            {t("list.next")}
          </Link>
        ) : null}
      </nav>
    </>
  );
}

export default async function AdminCarsPage({
  searchParams,
}: PageProps<"/[locale]/admin/cars">) {
  const t = await getTranslations("AdminCars");
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Suspense>
        <Cars searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
