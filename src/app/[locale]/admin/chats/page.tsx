import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveChats } from "@/components/admin/chat";
import {
  FilterTabs,
  PageHead,
  Pager,
  Row,
  RowList,
} from "@/components/admin/parts";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { formatDay, formatHour } from "@/lib/bookings/format";
import {
  CHAT_TABS,
  CHATS_PAGE,
  type ChatTab,
  countChats,
  listChats,
} from "@/lib/chat/queries";

type Param = string | string[] | undefined;
type Search = { show?: Param; page?: Param };
const one = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Chats({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, locale, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminChats"),
    getLocale().then((l) => l as Locale),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const tab = CHAT_TABS.find((v) => v === one(params.show)) ?? "open";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const [open, closed, chats] = await Promise.all([
    countChats("open"),
    countChats("closed"),
    listChats(tab, page),
  ]);
  const counts = { open, closed };
  const total = counts[tab];
  const pages = Math.max(1, Math.ceil(total / CHATS_PAGE));
  const href = (to: { tab?: ChatTab; page?: number }) => {
    const show = to.tab ?? tab;
    return {
      pathname: "/admin/chats" as const,
      query: {
        ...(show === "open" ? {} : { show }),
        ...(to.page ? { page: String(to.page) } : {}),
      },
    };
  };

  return (
    <>
      <LiveChats />
      <FilterTabs
        label={t("tabs")}
        items={CHAT_TABS.map((key) => ({
          href: href({ tab: key }),
          text: t(`show.${key}`),
          count: counts[key],
          current: key === tab,
        }))}
      />
      {chats.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border px-4 py-12 text-center">
          {total > 0 ? (
            <Link href={href({})} className="underline underline-offset-4">
              {t("firstPage")}
            </Link>
          ) : (
            t(`empty.${tab}`)
          )}
        </p>
      ) : (
        <RowList>
          {chats.map(({ id, updated_at, customer, messages: [last] }) => (
            <Row key={id}>
              <div className="min-w-0 flex-1 basis-60">
                <Link
                  href={`/admin/chats/${id}`}
                  className="inline-flex min-h-11 items-center font-semibold break-words underline-offset-4 hover:underline lg:min-h-0"
                >
                  {customer.full_name || customer.email}
                </Link>
                <p className="text-muted-foreground line-clamp-2 text-[0.9375rem] wrap-anywhere">
                  {last
                    ? last.sender_type === "customer"
                      ? last.content
                      : t("answered", { text: last.content })
                    : t("noMessages")}
                </p>
              </div>
              <span className="text-muted-foreground text-sm">
                {formatHour(last?.created_at ?? updated_at)}{" "}
                {formatDay(last?.created_at ?? updated_at, locale)}
              </span>
            </Row>
          ))}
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
    </>
  );
}

export default async function AdminChatsPage({
  searchParams,
}: PageProps<"/[locale]/admin/chats">) {
  const t = await getTranslations("AdminChats");
  return (
    <main className="flex flex-col gap-6">
      <PageHead title={t("title")}>{t("intro")}</PageHead>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Chats searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
