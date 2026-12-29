"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect as redirectOut } from "next/navigation";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/current-user";
import { requireCustomer } from "@/lib/auth/customer";
import { expireCarStatus } from "@/lib/catalog/cache";
import { refundOrder } from "@/lib/orders/refund";
import { reconcileOrder } from "@/lib/orders/settle";
import { orderCode } from "@/lib/orders/state";
import { getMyOrder } from "@/lib/orders/queries";
import { clientIp } from "@/lib/client-ip";
import { paymentProvider } from "@/lib/payments";
import { allow } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/site-url";
import { createAdminSupabase } from "@/lib/supabase/admin";

export type DepositError =
  | "not_agreed"
  | "unavailable"
  | "other_pending"
  | "closed"
  | "too_fast"
  | "failed";
export type CancelError = "too_late" | "closed" | "too_fast" | "failed";
export type CancelState = { error: CancelError } | null;
export type DepositState = { error: DepositError; orderId?: string } | null;

const id = z.uuid();
const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** A new payment on a waiting order: the gateway's address, or null when it waits no more. */
async function paymentUrl(
  userId: string,
  orderId: string,
): Promise<string | null> {
  const provider = paymentProvider();
  if (!provider) return null;
  const db = createAdminSupabase();
  const [{ data: payment, error }, { data: order }, locale, h] =
    await Promise.all([
      db
        .rpc("start_payment", {
          p_user: userId,
          p_order: orderId,
          p_provider: provider.name,
        })
        .maybeSingle(),
      db.from("orders").select("expires_at").eq("id", orderId).single(),
      getLocale() as Promise<Locale>,
      headers(),
    ]);
  if (error) throw new Error("start_payment failed", { cause: error });
  if (!payment || !order?.expires_at) return null;
  return provider.payUrl({
    ref: payment.transaction_ref,
    amount: payment.amount,
    createdAt: new Date(payment.created_at),
    expiresAt: new Date(order.expires_at),
    description: `Dat coc don ${orderCode(orderId)}`,
    ip: clientIp(h),
    locale,
    returnUrl: absoluteUrl(`/api/payments/return/${locale}`),
  });
}

/** Holds the car for the customer and sends them to the gateway. */
export async function placeDeposit(
  _prev: DepositState,
  formData: FormData,
): Promise<DepositState> {
  const user = await requireCustomer(field(formData, "next"));
  const carId = id.safeParse(field(formData, "carId"));
  if (!carId.success) return { error: "unavailable" };
  if (field(formData, "agree") !== "on") return { error: "not_agreed" };
  if (!paymentProvider()) return { error: "closed" };
  if (!(await allow("deposit", user.id))) return { error: "too_fast" };

  let url: string | null;
  try {
    const { data, error } = await createAdminSupabase()
      .rpc("create_deposit_order", { p_user: user.id, p_car: carId.data })
      .single();
    if (error) throw new Error("create_deposit_order failed", { cause: error });
    // Also when it is not available: what the page showed was out of date.
    expireCarStatus(carId.data);
    if (data.result === "other_pending")
      return { error: "other_pending", orderId: data.order_id };
    if (data.result === "unavailable") return { error: "unavailable" };
    url = await paymentUrl(user.id, data.order_id);
  } catch (error) {
    console.error("placeDeposit failed", error);
    return { error: "failed" };
  }
  if (!url) return { error: "unavailable" };
  redirectOut(url);
}

const orderPath = (orderId: string) => `/account/orders/${orderId}`;

/** Back to the order, which says to try again later. */
const tooFast = async (orderId: string) =>
  redirect({
    href: { pathname: orderPath(orderId), query: { busy: "1" } },
    locale: await getLocale(),
  });

/** Another try at paying a waiting order. */
export async function payOrder(formData: FormData): Promise<void> {
  const user = await requireCustomer("/account/orders");
  const orderId = id.parse(field(formData, "orderId"));
  if (!(await allow("deposit", user.id))) return tooFast(orderId);
  const url = await paymentUrl(user.id, orderId);
  if (url) redirectOut(url);
  redirect({ href: orderPath(orderId), locale: await getLocale() });
}

/** Lets the car go before paying. */
export async function cancelOrder(formData: FormData): Promise<void> {
  const user = await requireCustomer("/account/orders");
  const orderId = id.parse(field(formData, "orderId"));
  if (!(await allow("orderCancel", user.id))) return tooFast(orderId);
  const { error } = await createAdminSupabase().rpc("cancel_pending_order", {
    p_user: user.id,
    p_order: orderId,
  });
  if (error) throw new Error("cancel_pending_order failed", { cause: error });
  const order = await getMyOrder(user.id, orderId);
  if (order?.car) expireCarStatus(order.car.id);
  redirect({ href: orderPath(orderId), locale: await getLocale() });
}

/**
 * Gives up a paid order. `refund` is what the page promised: when the 24 hours
 * ran out in between, nothing is cancelled and the customer decides again.
 */
export async function cancelPaidOrder(
  _prev: CancelState,
  formData: FormData,
): Promise<CancelState> {
  const user = await requireCustomer("/account/orders");
  const orderId = id.safeParse(field(formData, "orderId"));
  if (!orderId.success) return { error: "closed" };
  if (!(await allow("orderCancel", user.id))) return { error: "too_fast" };

  try {
    const { data, error } = await createAdminSupabase()
      .rpc("cancel_order", {
        p_order: orderId.data,
        p_actor: user.id,
        p_by: "customer",
        p_expect_refund: field(formData, "refund") === "1",
      })
      .single();
    if (error) throw new Error("cancel_order failed", { cause: error });
    if (data.result === "too_late") {
      refresh();
      return { error: "too_late" };
    }
    if (data.result !== "cancelled") return { error: "closed" };
    expireCarStatus(data.car_id);
    if (data.refund) await sendRefund(orderId.data, user.id);
  } catch (error) {
    console.error("cancelPaidOrder failed", error);
    return { error: "failed" };
  }
  return redirect({
    href: orderPath(orderId.data),
    locale: await getLocale(),
  });
}

/** The order is cancelled by now: a refund that fails waits for staff. */
async function sendRefund(orderId: string, userId: string): Promise<void> {
  try {
    await refundOrder(orderId, {
      id: userId,
      by: "customer",
      ip: clientIp(await headers()),
    });
  } catch (error) {
    console.error("refund failed", error);
  }
}

/**
 * For the order's page while it waits: looks the payment up, and says whether
 * the order still waits.
 */
export async function checkOrder(orderId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || !id.safeParse(orderId).success) return false;
  const order = await getMyOrder(user.id, orderId);
  if (!order) return false;
  if (order.status !== "pending_payment" && order.status !== "expired")
    return false;
  // Asked too often: it says what it knows, without asking the gateway.
  if (!(await allow("orderCheck", user.id)))
    return order.status === "pending_payment";
  try {
    await reconcileOrder(orderId, clientIp(await headers()));
  } catch (error) {
    console.error("payment lookup failed", error);
  }
  if (order.status === "expired" && order.car) expireCarStatus(order.car.id);
  return (await getMyOrder(user.id, orderId))?.status === "pending_payment";
}
