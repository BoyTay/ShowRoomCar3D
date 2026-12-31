import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHead, Pager, Pill, Row, RowList } from "@/components/admin/parts";
import { EraseAccount } from "@/components/admin/erase-account";
import { RoleChange } from "@/components/admin/role-change";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listErasureRequests } from "@/lib/admin/erasure";
import { ilikeAnyFilter } from "@/lib/admin/ilike-filter";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ERASED_EMAIL } from "@/lib/auth/erased";
import { hasRole } from "@/lib/auth/roles";
import { initials } from "@/lib/initials";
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
    .not("email", "like", ERASED_EMAIL)
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  const filter = ilikeAnyFilter(["email", "full_name"], q);
  if (filter) query = query.or(filter);
  const [{ data: rows, count, error }, requests] = await Promise.all([
    query,
    listErasureRequests(),
  ]);
  if (error) throw new Error(`profiles query failed: ${error.message}`);

  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (p: number) => ({
    pathname: "/admin/users" as const,
    query: { ...(q ? { q } : {}), page: String(p) },
  });

  return (
    <>
      {requests.length > 0 ? (
        <section aria-labelledby="erasure" className="flex flex-col gap-3">
          <h2 id="erasure" className="text-lg font-semibold">
            {t("erasure.title")}
          </h2>
          <p className="text-muted-foreground max-w-prose">
            {t("erasure.intro")}
          </p>
          <RowList>
            {requests.map((request) => {
              const name = request.full_name || request.email;
              return (
                <Row key={request.id}>
                  <div className="min-w-0 flex-1 basis-48">
                    <span className="block font-semibold break-words">
                      {name}
                    </span>
                    <span className="text-muted-foreground block text-sm break-all">
                      {request.full_name ? request.email : null}
                    </span>
                  </div>
                  <span className="text-muted-foreground text-sm">
                    {t("erasure.since", {
                      date: format.dateTime(
                        new Date(request.deletion_requested_at!),
                        DATE_FORMAT,
                      ),
                    })}
                  </span>
                  <EraseAccount userId={request.id} name={name} />
                </Row>
              );
            })}
          </RowList>
        </section>
      ) : null}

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
        <RowList>
          {rows.map((row) => {
            const name = row.full_name || row.email;
            return (
              <Row key={row.id}>
                <span
                  aria-hidden="true"
                  className="bg-muted grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold"
                >
                  {initials(name)}
                </span>
                <div className="min-w-0 flex-1 basis-48">
                  <span className="block font-semibold break-words">
                    {name}
                    {row.id === user.id ? (
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        ({t("users.you")})
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground block text-sm break-all">
                    {row.full_name ? row.email : null}
                  </span>
                </div>
                <span className="text-muted-foreground text-sm whitespace-nowrap max-lg:hidden">
                  {t("users.since", {
                    date: format.dateTime(
                      new Date(row.created_at),
                      DATE_FORMAT,
                    ),
                  })}
                </span>
                <span className="lg:w-32">
                  <Pill tone={row.role === "customer" ? "plain" : "strong"}>
                    {t(`roles.${row.role}`)}
                  </Pill>
                </span>
                <span className="flex justify-end max-sm:ml-auto sm:w-32">
                  {row.id === user.id ? null : (
                    <RoleChange userId={row.id} name={name} role={row.role} />
                  )}
                </span>
              </Row>
            );
          })}
        </RowList>
      )}

      <Pager
        label={t("users.pageOf", { page, pages, total })}
        prev={
          page > 1 ? { href: pageHref(page - 1), label: t("users.prev") } : null
        }
        next={
          page < pages
            ? { href: pageHref(page + 1), label: t("users.next") }
            : null
        }
      />
    </>
  );
}

export default async function AdminUsersPage({
  searchParams,
}: PageProps<"/[locale]/admin/users">) {
  const t = await getTranslations("Admin");
  return (
    <main className="flex flex-col gap-6">
      <PageHead title={t("users.title")}>{t("users.intro")}</PageHead>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <UsersTable searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
