import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminTable, Pill } from "@/components/admin/parts";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { createServerSupabase } from "@/lib/supabase/server";

/** Unfinished cars listed at most; the rest are on the cars page. */
const LIMIT = 10;

async function Overview() {
  const [user, t, tCars] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin.home"),
    getTranslations("AdminCars"),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();

  // Session client: staff see hidden cars too (RLS).
  const supabase = await createServerSupabase();
  const count = () =>
    supabase.from("cars").select("id", { count: "exact", head: true });
  const [all, shown, unfinished] = await Promise.all([
    count(),
    count().eq("is_published", true),
    supabase
      .from("cars")
      .select(
        "id, year, is_published, thumbnail_url, glb_url, car_models(name, brands(name))",
        { count: "exact" },
      )
      .or("is_published.is.false,thumbnail_url.is.null,glb_url.is.null")
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);
  const error = all.error ?? shown.error ?? unfinished.error;
  if (error) throw new Error(`overview query failed: ${error.message}`);

  const total = all.count ?? 0;
  const published = shown.count ?? 0;
  const figures = [
    { label: t("total"), value: total },
    { label: t("published"), value: published },
    { label: t("hidden"), value: total - published },
  ];

  return (
    <>
      <dl className="grid max-w-xl grid-cols-3 divide-x border-y">
        {figures.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-col-reverse justify-end px-4 py-4 first:pl-0"
          >
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="font-heading text-3xl font-semibold tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="unfinished" className="flex flex-col gap-3">
        <h2 id="unfinished" className="text-lg font-semibold">
          {t("unfinished")}
        </h2>
        {unfinished.data!.length === 0 ? (
          <p className="text-muted-foreground">
            {t(total === 0 ? "noCars" : "allDone")}
          </p>
        ) : (
          <AdminTable>
            <thead>
              <tr>
                <th>{tCars("list.car")}</th>
                <th>{t("missing")}</th>
                <th>
                  <span className="sr-only">{tCars("list.manage")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {unfinished.data!.map((car) => {
                const name =
                  `${car.car_models?.brands?.name ?? ""} ${car.car_models?.name ?? ""} ${car.year}`.trim();
                return (
                  <tr key={car.id}>
                    <td className="font-medium">{name}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {car.thumbnail_url ? null : (
                          <Pill tone="missing">{t("noCover")}</Pill>
                        )}
                        {car.glb_url ? null : (
                          <Pill tone="missing">{t("noModel")}</Pill>
                        )}
                        {car.is_published ? null : (
                          <Pill tone="plain">{tCars("published.no")}</Pill>
                        )}
                      </div>
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/admin/cars/${car.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        {tCars("list.manage")}
                        <span className="sr-only"> {name}</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </AdminTable>
        )}
        {(unfinished.count ?? 0) > LIMIT ? (
          <p className="text-muted-foreground text-sm">
            {t("more", { count: (unfinished.count ?? 0) - LIMIT })}
          </p>
        ) : null}
      </section>
    </>
  );
}

export default async function AdminHomePage() {
  const t = await getTranslations("Admin");
  return (
    <main className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">{t("nav.home")}</h1>
      <Suspense>
        <Overview />
      </Suspense>
    </main>
  );
}
