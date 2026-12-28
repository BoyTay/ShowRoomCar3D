import type { Database } from "@/types/database";

export type OrderStatus = Database["public"]["Enums"]["order_status"];

/** A paid deposit is given back in full when cancelled within this time. */
export const FREE_CANCEL_HOURS = 24;

/** Used when app_settings has no value; the database falls back to the same. */
export const DEFAULT_DEPOSIT_RATE = 0.05;
export const DEFAULT_HOLD_MINUTES = 15;
export const DEFAULT_MAX_DEPOSIT = 50_000_000;

/**
 * The status to show. The job that expires orders runs once a minute, so an
 * order can be overdue and still marked as waiting.
 */
export function shownStatus(
  order: { status: OrderStatus; expires_at: string | null },
  now: Date,
): OrderStatus {
  return order.status === "pending_payment" &&
    order.expires_at !== null &&
    new Date(order.expires_at) <= now
    ? "expired"
    : order.status;
}

export function freeCancelUntil(paidAt: string): Date {
  return new Date(new Date(paidAt).getTime() + FREE_CANCEL_HOURS * 3_600_000);
}

type PaymentState = {
  status: Database["public"]["Enums"]["payment_status"];
  refund_due: boolean;
};

/** A payment's status as shown: money that still has to go back stands out. */
export const shownPayment = (payment: PaymentState) =>
  payment.refund_due ? "refund_due" : payment.status;

/** What customer and staff call an order: the start of its id. */
export const orderCode = (id: string) => id.slice(0, 8).toUpperCase();

/**
 * Same sum as create_deposit_order, which decides the real amount. `capped`:
 * the share of the price would be more than the ceiling.
 */
export function depositOf(price: number, rate: number, max: number) {
  const share = Math.max(1, Math.round(price * rate));
  return { amount: Math.min(share, max), capped: share > max };
}

/** "14:05" of the time left; never negative. */
export function timeLeft(until: Date, now: Date): string {
  const seconds = Math.max(
    0,
    Math.ceil((until.getTime() - now.getTime()) / 1000),
  );
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** On a car page, opens the deposit dialog: where signing in leads back to. */
export const DEPOSIT_ANCHOR = "deposit";
