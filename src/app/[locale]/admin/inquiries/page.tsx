import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { InquiryActions } from "@/components/admin/inquiry-actions";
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
  countInquiries,
  INQUIRIES_PAGE,
  INQUIRY_STATUSES,
  type InquiryStatus,
  listInquiries,
} from "@/lib/inquiries/queries";
import { orderCarName } from "@/lib/orders/queries";

type Param = string | string[] | undefined;
type Search = { show?: Param; page?: Param };
const one = (v: Param) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Inquiries({ searchParams }: { searchParams: Promise<Search> }) {
  const [user, t, locale, params] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminInquiries"),
    getLocale().then((l) => l as Locale),
    searchParams,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const tab = INQUIRY_STATUSES.find((v) => v === one(params.show)) ?? "new";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const [counts, inquiries] = await Promise.all([
    countInquiries(),
    listInquiries(tab, page),
  ]);
  const total = counts[tab];
  const pages = Math.max(1, Math.ceil(total / INQUIRIES_PAGE));
  const href = (to: { tab?: InquiryStatus; page?: number }) => {
    const show = to.tab ?? tab;
    return {
      pathname: "/admin/inquiries" as const,
      query: {
        ...(show === "new" ? {} : { show }),
        ...(to.page ? { page: String(to.page) } : {}),
      },
    };
  };

  return (
    <>
      <FilterTabs
        label={t("tabs")}
        items={INQUIRY_STATUSES.map((key) => ({
          href: href({ tab: key }),
          text: t(`show.${key}`),
          count: counts[key],
          current: key === tab,
        }))}
      />
      {inquiries.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border px-4 py-12 text-center">
          {total > 0 ? (
            <Link
              href={href({ page: 1 })}
              className="underline underline-offset-4"
            >
              {t("firstPage")}
            </Link>
          ) : (
            t(`empty.${tab}`)
          )}
        </p>
      ) : (
        <RowList>
          {inquiries.map((inquiry) => {
            const car = orderCarName(inquiry);
            const subject = car ? t("subjectCar", { car }) : t("subject");
            return (
              <Row key={inquiry.id}>
                <div className="min-w-0 flex-1 basis-80">
                  <p className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-semibold break-words">
                      {inquiry.name}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {formatHour(inquiry.created_at)}{" "}
                      {formatDay(inquiry.created_at, locale)}
                    </span>
                  </p>
                  <p className="flex flex-wrap gap-x-4 text-[0.9375rem]">
                    <a
                      href={`mailto:${encodeURIComponent(inquiry.email)}?subject=${encodeURIComponent(subject)}`}
                      className="inline-flex min-h-11 items-center break-all underline underline-offset-4 lg:min-h-0"
                    >
                      {inquiry.email}
                    </a>
                    {inquiry.phone ? (
                      <a
                        href={`tel:${inquiry.phone}`}
                        className="inline-flex min-h-11 items-center underline underline-offset-4 lg:min-h-0"
                      >
                        {inquiry.phone}
                      </a>
                    ) : null}
                    {inquiry.car ? (
                      <Link
                        href={`/admin/cars/${inquiry.car.id}`}
                        className="inline-flex min-h-11 items-center underline underline-offset-4 lg:min-h-0"
                      >
                        {car}
                      </Link>
                    ) : null}
                  </p>
                  <p className="mt-2 max-w-[68ch] break-words whitespace-pre-line">
                    {inquiry.message}
                  </p>
                </div>
                <InquiryActions
                  id={inquiry.id}
                  status={inquiry.status}
                  who={inquiry.name}
                />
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
    </>
  );
}

export default async function AdminInquiriesPage({
  searchParams,
}: PageProps<"/[locale]/admin/inquiries">) {
  const t = await getTranslations("AdminInquiries");
  return (
    <main className="flex flex-col gap-6">
      <PageHead title={t("title")}>{t("intro")}</PageHead>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Inquiries searchParams={searchParams as Promise<Search>} />
      </Suspense>
    </main>
  );
}
