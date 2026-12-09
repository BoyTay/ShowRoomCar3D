import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoleForm } from "@/components/admin/role-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { ilikeAnyFilter } from "@/lib/admin/ilike-filter";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { createServerSupabase } from "@/lib/supabase/server";

const PAGE_SIZE = 20;
const DATE_FORMAT = { dateStyle: "medium" } as const;

type Search = { q?: string | string[]; page?: string | string[] };
const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";

async function UsersTable({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, format, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin"),
    getFormatter(),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "admin")) notFound();

  const q = one(params.q).slice(0, 100);
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const from = (page - 1) * PAGE_SIZE;

  // Regular client: RLS lets staff and admins read every profile.
  const supabase = await createServerSupabase();
  let query = supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  const filter = ilikeAnyFilter(["email", "full_name"], q);
  if (filter) query = query.or(filter);
  const { data: rows, count, error } = await query;
  if (error) throw new Error(`profiles query failed: ${error.message}`);

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => ({
    pathname: "/admin/users" as const,
    query: { ...(q ? { q } : {}), page: String(p) },
  });

  return (
    <>
      <form className="flex max-w-md items-end gap-2" role="search">
        <label className="flex flex-1 flex-col gap-1 text-sm">
          {t("users.searchLabel")}
          <Input name="q" defaultValue={q} type="search" />
        </label>
        <Button type="submit" variant="outline">
          {t("users.search")}
        </Button>
      </form>

      {rows.length === 0 ? (
        <p className="text-muted-foreground">{t("users.empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground border-b">
              <tr>
                <th className="py-2 pr-4 font-medium">{t("users.email")}</th>
                <th className="py-2 pr-4 font-medium">{t("users.fullName")}</th>
                <th className="py-2 pr-4 font-medium">
                  {t("users.createdAt")}
                </th>
                <th className="py-2 font-medium">{t("users.role")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isSelf = row.id === user.id;
                return (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="py-2 pr-4">
                      {row.email}
                      {isSelf ? (
                        <span className="text-muted-foreground">
                          {" "}
                          ({t("users.you")})
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-4">{row.full_name}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {format.dateTime(new Date(row.created_at), DATE_FORMAT)}
                    </td>
                    <td className="py-2">
                      <RoleForm
                        userId={row.id}
                        email={row.email}
                        role={row.role}
                        disabled={isSelf}
                      />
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
            {t("users.prev")}
          </Link>
        ) : null}
        <span className="text-muted-foreground">
          {t("users.pageOf", { page, pages, total })}
        </span>
        {page < pages ? (
          <Link href={pageHref(page + 1)} className="underline">
            {t("users.next")}
          </Link>
        ) : null}
      </nav>
    </>
  );
}

export default async function AdminUsersPage({
  searchParams,
}: PageProps<"/[locale]/admin/users">) {
  const t = await getTranslations("Admin");
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t("users.title")}</h1>
      <Suspense>
        <UsersTable searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
