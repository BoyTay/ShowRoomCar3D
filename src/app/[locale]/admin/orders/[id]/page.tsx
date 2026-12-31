import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { z } from "zod";
import {
  OrderActions,
  RecordRefundButton,
  RefundButton,
} from "@/components/admin/order-actions";
import { BackLink } from "@/components/admin/parts";
import { OrderStatusBadge } from "@/components/orders/order-status";
import { buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getOrder } from "@/lib/admin/orders";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";
import { formatMoney } from "@/lib/money";
import { isErased } from "@/lib/auth/erased";
import { formatDateTime } from "@/lib/orders/format";
import { orderCarName } from "@/lib/orders/queries";
import {
  freeCancelUntil,
  orderCode,
  shownPayment,
  shownStatus,
} from "@/lib/orders/state";

/** Refusals staff get told in words: AdminOrders.why. */
const KNOWN = ["02", "03", "09", "91", "95", "97", "no_answer"] as const;

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 px-4 py-4 text-[0.9375rem]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 text-right font-medium break-words tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-lg border">
      <h2 className="flex min-h-14 items-center border-b px-4 text-lg">
        {title}
      </h2>
      {children}
    </section>
  );
}

async function Order({ params }: { params: Promise<{ id: string }> }) {
  const [user, t, locale, { id }] = await Promise.all([
    getCurrentUser(),
    getTranslations("AdminOrders"),
    getLocale().then((l) => l as Locale),
    params,
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const order = z.uuid().safeParse(id).success ? await getOrder(id) : null;
  if (!order) notFound();

  const money = (amount: number) => formatMoney(amount, "VND", locale);
  const time = (value: string | Date) => formatDateTime(value, locale);
  const code = orderCode(order.id);
  const status = shownStatus(order, new Date());
  const paid = status === "deposit_paid";
  const { customer } = order;

  const facts: [string, ReactNode][] = [
    [t("price"), money(order.total_price)],
    [t("deposit"), money(order.deposit_amount)],
    [t("placedAt"), time(order.created_at)],
  ];
  if (status === "pending_payment" && order.expires_at)
    facts.push([t("expiresAt"), time(order.expires_at)]);
  if (order.paid_at) facts.push([t("paidAt"), time(order.paid_at)]);
  if (paid && order.paid_at)
    facts.push([t("freeUntil"), time(freeCancelUntil(order.paid_at))]);
  if (order.cancelled_at)
    facts.push([
      t("cancelledAt"),
      <>
        {time(order.cancelled_at)}
        {order.cancelled_by === "customer" || order.cancelled_by === "showroom"
          ? `, ${t(`by.${order.cancelled_by}`).toLowerCase()}`
          : null}
      </>,
    ]);
  if (order.cancel_reason) facts.push([t("reason"), order.cancel_reason]);

  const why = (error: string) => {
    const known = KNOWN.find((k) => k === error);
    return known ? t(`why.${known}`) : t("why.other", { code: error });
  };
  const payments = order.payments.toSorted((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col items-start gap-2">
          <h1 className="text-[1.75rem] leading-tight">
            {t("order", { code })}
          </h1>
          <OrderStatusBadge status={status} />
        </div>
        {paid || status === "pending_payment" ? (
          <OrderActions
            orderId={order.id}
            code={code}
            paid={paid}
            amount={money(order.deposit_amount)}
          />
        ) : null}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={t("details")}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
              <span className="font-semibold">
                {orderCarName(order) ?? order.car?.slug}
              </span>
              {order.car ? (
                <Link
                  href={`/admin/cars/${order.car.id}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {t("openCar")}
                </Link>
              ) : null}
            </div>
            <Facts rows={facts} />
          </Panel>
          <Panel title={t("customer")}>
            <Facts
              rows={[
                [
                  t("name"),
                  isErased(customer?.email)
                    ? t("erased")
                    : customer?.full_name || t("none"),
                ],
                [
                  t("email"),
                  customer && !isErased(customer.email) ? (
                    <a
                      href={`mailto:${customer.email}`}
                      className="break-all underline underline-offset-4"
                    >
                      {customer.email}
                    </a>
                  ) : (
                    t("none")
                  ),
                ],
                [
                  t("phone"),
                  customer?.phone ? (
                    <a
                      href={`tel:${customer.phone}`}
                      className="underline underline-offset-4"
                    >
                      {customer.phone}
                    </a>
                  ) : (
                    t("none")
                  ),
                ],
              ]}
            />
          </Panel>
        </div>

        <Panel title={t("payments")}>
          {payments.length === 0 ? (
            <p className="text-muted-foreground px-4 py-10 text-center">
              {t("noPayments")}
            </p>
          ) : (
            <ul className="divide-y">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-col gap-2 px-4 py-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                    <div>
                      <span className="block font-semibold tabular-nums">
                        {money(payment.amount)}
                      </span>
                      <span className="text-muted-foreground block text-sm">
                        {time(payment.created_at)},{" "}
                        {t(`payment.${shownPayment(payment)}`).toLowerCase()}
                      </span>
                    </div>
                    {payment.refund_due ? (
                      <div className="flex flex-wrap gap-2.5">
                        <RefundButton
                          paymentId={payment.id}
                          amount={money(payment.amount)}
                          again={payment.refund_error !== null}
                        />
                        <RecordRefundButton
                          paymentId={payment.id}
                          amount={money(payment.amount)}
                        />
                      </div>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground text-sm break-all">
                    {t("ref")}: {payment.transaction_ref}
                  </p>
                  {payment.refunded_at ? (
                    <p className="text-sm break-words">
                      {payment.refund_reference
                        ? t("refundedByHand", {
                            time: time(payment.refunded_at),
                            reference: payment.refund_reference,
                          })
                        : t("refunded", { time: time(payment.refunded_at) })}
                    </p>
                  ) : null}
                  {payment.refund_due && payment.refund_error ? (
                    <Notice tone="warning">
                      {t("refundError", { why: why(payment.refund_error) })}
                    </Notice>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

export default async function AdminOrderPage({
  params,
}: PageProps<"/[locale]/admin/orders/[id]">) {
  const t = await getTranslations("AdminOrders");
  return (
    <main className="flex flex-col gap-6">
      <BackLink href="/admin/orders">{t("back")}</BackLink>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
        <Order params={params} />
      </Suspense>
    </main>
  );
}
