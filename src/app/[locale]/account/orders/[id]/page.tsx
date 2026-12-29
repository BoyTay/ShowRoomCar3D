import { IconChevronLeft } from "@tabler/icons-react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { cancelOrder, payOrder } from "@/app/[locale]/account/orders/actions";
import { CancelPaid } from "@/components/orders/cancel-paid";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { OrderWatch } from "@/components/orders/order-watch";
import { SubmitButton } from "@/components/orders/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { publicAssetUrl } from "@/lib/assets";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/orders/format";
import { getMyOrder, orderCarName, type MyOrder } from "@/lib/orders/queries";
import {
  freeCancelUntil,
  orderCode,
  shownPayment,
  shownStatus,
} from "@/lib/orders/state";
import { SHOWROOM } from "@/lib/showroom";

type Props = PageProps<"/[locale]/account/orders/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "Orders" });
  return { title: t("order", { code: orderCode(id) }) };
}

/** Waiting for its payment: the time left, and the two ways on. */
async function Waiting({
  order,
  returned,
  busy,
}: {
  order: MyOrder;
  /** Just back from the gateway, which said the payment went through. */
  returned: boolean;
  /** Pressed a button too often. */
  busy: boolean;
}) {
  const t = await getTranslations("Orders");
  return (
    <>
      <OrderWatch
        orderId={order.id}
        expiresAt={order.expires_at!}
        now={new Date().toISOString()}
      />
      {busy ? (
        <Notice tone="error" role="alert">
          {t("tooFast")}
        </Notice>
      ) : null}
      {returned ? (
        <Notice tone="info" role="status">
          {t("confirming")}
        </Notice>
      ) : (
        <p>{t("text.pending_payment")}</p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <form action={payOrder}>
          <input type="hidden" name="orderId" value={order.id} />
          <SubmitButton size="lg" variant={returned ? "outline" : "default"}>
            {t("pay")}
          </SubmitButton>
        </form>
        <form action={cancelOrder}>
          <input type="hidden" name="orderId" value={order.id} />
          <SubmitButton size="lg" variant="outline">
            {t("cancel")}
          </SubmitButton>
        </form>
      </div>
      <p className="text-muted-foreground text-sm">{t("sandbox")}</p>
    </>
  );
}

/** Paid: until when it can be cancelled for free, and the way to do it. */
async function Paid({ order, paidAt }: { order: MyOrder; paidAt: string }) {
  const [t, locale] = await Promise.all([
    getTranslations("Orders"),
    getLocale().then((l) => l as Locale),
  ]);
  const until = freeCancelUntil(paidAt);
  const free = new Date() < until;
  return (
    <>
      <p className="leading-relaxed">
        {t("text.deposit_paid", { phone: SHOWROOM.phoneShown })}
      </p>
      <p className="leading-relaxed">
        {t(free ? "cancelPaid.free" : "cancelPaid.late", {
          until: formatDateTime(until, locale),
        })}
      </p>
      <CancelPaid
        orderId={order.id}
        free={free}
        amount={formatMoney(order.deposit_amount, "VND", locale)}
      />
    </>
  );
}

/** Cancelled after paying: by whom, and what happens to the deposit. */
async function Cancelled({ order }: { order: MyOrder }) {
  const t = await getTranslations("Orders");
  // The deposit itself, not only a second payment made by mistake.
  const due = order.payments
    .filter((p) => p.status === "succeeded")
    .every((p) => p.refund_due);
  const reference = order.payments.find(
    (p) => p.refund_reference,
  )?.refund_reference;
  return (
    <>
      {order.cancelled_by === "showroom" ? (
        <p className="leading-relaxed">
          {t("byShowroom")}{" "}
          {order.cancel_reason
            ? t("reason", { reason: order.cancel_reason })
            : null}
        </p>
      ) : null}
      {order.paid_at && order.status === "cancelled" ? (
        due ? (
          <Notice tone="warning">
            {t("refunding", { phone: SHOWROOM.phoneShown })}
          </Notice>
        ) : (
          <p className="leading-relaxed">{t("forfeited")}</p>
        )
      ) : null}
      <p className="leading-relaxed break-words">
        {order.status === "refunded" && reference
          ? t("refundedByHand", { reference, phone: SHOWROOM.phoneShown })
          : t(`text.${order.status}`)}
      </p>
    </>
  );
}

async function OrderBody({ params, searchParams }: Props) {
  const [{ id }, { returned, busy }, t, locale, user] = await Promise.all([
    params,
    searchParams,
    getTranslations("Orders"),
    getLocale().then((l) => l as Locale),
    getCurrentUser(),
  ]);
  if (!user) return null;
  const order = z.uuid().safeParse(id).success
    ? await getMyOrder(user.id, id)
    : null;
  if (!order) notFound();

  const status = shownStatus(order, new Date());
  const name = orderCarName(order) ?? t("hiddenCar");
  // Money that came in without a car for it; a cancelled deposit is told apart.
  const refundDue =
    order.payments.some((p) => p.refund_due) &&
    !(order.paid_at && order.status === "cancelled");
  // The tries without an answer say nothing to the customer.
  const payments = order.payments
    .filter((p) => p.status !== "pending")
    .toSorted((a, b) => a.created_at.localeCompare(b.created_at));
  const rows: [string, string][] = [
    [t("code"), orderCode(order.id)],
    [t("placedAt"), formatDateTime(order.created_at, locale)],
    [t("price"), formatMoney(order.total_price, "VND", locale)],
    [t("deposit"), formatMoney(order.deposit_amount, "VND", locale)],
  ];
  if (order.paid_at)
    rows.push([t("paidAt"), formatDateTime(order.paid_at, locale)]);

  return (
    <div className="grid items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className="flex max-w-2xl flex-col items-start gap-5">
        <div className="flex flex-col items-start gap-3">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight">
            {t(`heading.${status}`)}
          </h1>
          <OrderStatusBadge status={status} />
        </div>
        {refundDue ? (
          <Notice tone="warning">
            {t("refundDue", { phone: SHOWROOM.phoneShown })}
          </Notice>
        ) : null}
        {status === "pending_payment" ? (
          <Waiting
            order={order}
            returned={returned === "1"}
            busy={busy === "1"}
          />
        ) : status === "deposit_paid" && order.paid_at ? (
          <Paid order={order} paidAt={order.paid_at} />
        ) : status === "cancelled" || status === "refunded" ? (
          <Cancelled order={order} />
        ) : (
          <p className="leading-relaxed">
            {t(`text.${status}`, { phone: SHOWROOM.phoneShown })}
          </p>
        )}
        {status === "expired" ||
        status === "cancelled" ||
        status === "refunded" ? (
          <Link
            href={order.car ? `/cars/${order.car.slug}` : "/cars"}
            className={buttonVariants({ size: "lg" })}
          >
            {t(order.car ? "backToCar" : "browse")}
          </Link>
        ) : null}
        <Link
          href="/deposit-terms"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {t("terms")}
        </Link>
      </section>

      <section aria-label={t("summary")} className="flex flex-col gap-4">
        {order.car?.thumbnail_url ? (
          // The list's small photo, as it is.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={publicAssetUrl("car-media", order.car.thumbnail_url)}
            alt=""
            width={640}
            height={360}
            className="bg-card aspect-video w-full rounded-sm object-cover"
          />
        ) : null}
        <h2 className="text-xl font-semibold">{name}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[0.9375rem]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {payments.length > 0 ? (
          <>
            <h3 className="border-t pt-4 font-semibold">
              {t("payments.title")}
            </h3>
            <ul className="flex flex-col gap-2.5 text-[0.9375rem]">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-6"
                >
                  <span className="text-muted-foreground">
                    {formatDateTime(payment.created_at, locale)}
                  </span>
                  <span className="text-right font-medium tabular-nums">
                    {formatMoney(payment.amount, "VND", locale)}
                    <span className="text-muted-foreground block font-normal">
                      {t(`payments.${shownPayment(payment)}`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>
    </div>
  );
}

export default async function OrderPage(props: Props) {
  const t = await getTranslations("Orders");
  return (
    <main className="mx-auto flex w-full max-w-[85rem] flex-col gap-6 px-5 py-8 lg:px-10 lg:py-10">
      <Link
        href="/account/orders"
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1 self-start"
      >
        <IconChevronLeft aria-hidden className="size-5" />
        {t("title")}
      </Link>
      <Suspense fallback={<Skeleton className="h-72" />}>
        <OrderBody {...props} />
      </Suspense>
    </main>
  );
}
