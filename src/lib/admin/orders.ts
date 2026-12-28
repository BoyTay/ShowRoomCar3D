import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/orders/state";

export const ORDER_TABS = [
  "all",
  "paid",
  "refund",
  "pending",
  "completed",
  "ended",
] as const;
export type OrderTab = (typeof ORDER_TABS)[number];

export const ORDERS_PAGE = 20;

/** `refund` goes by the payments instead: any order can have money to give back. */
const STATUSES: Record<Exclude<OrderTab, "all" | "refund">, OrderStatus[]> = {
  paid: ["deposit_paid"],
  pending: ["pending_payment"],
  completed: ["completed"],
  ended: ["cancelled", "expired", "refunded"],
};

const CAR =
  "car:cars(id, slug, year, thumbnail_url, model:car_models(name, brand:brands(name)))" as const;
const CUSTOMER = "customer:profiles(full_name, email, phone)" as const;

/** How many orders each tab holds. Session client: staff read every order (RLS). */
export async function countOrders(): Promise<Record<OrderTab, number>> {
  const db = await createServerSupabase();
  const counts = await Promise.all(
    ORDER_TABS.map(async (tab) => {
      const head = { count: "exact", head: true } as const;
      const query =
        tab === "refund"
          ? db
              .from("orders")
              .select("id, payments!inner(id)", head)
              .eq("payments.refund_due", true)
          : tab === "all"
            ? db.from("orders").select("id", head)
            : db.from("orders").select("id", head).in("status", STATUSES[tab]);
      const { count, error } = await query;
      if (error) throw new Error("orders count failed", { cause: error });
      return [tab, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<OrderTab, number>;
}

const ROW =
  `id, status, deposit_amount, expires_at, created_at, ${CAR}, ${CUSTOMER}` as const;

/** One page of a tab, newest first. */
export async function listOrders(tab: OrderTab, page: number) {
  const db = await createServerSupabase();
  const from = (page - 1) * ORDERS_PAGE;
  const query =
    tab === "refund"
      ? db
          .from("orders")
          .select(`${ROW}, payments!inner(refund_due)`)
          .eq("payments.refund_due", true)
      : tab === "all"
        ? db.from("orders").select(`${ROW}, payments(refund_due)`)
        : db
            .from("orders")
            .select(`${ROW}, payments(refund_due)`)
            .in("status", STATUSES[tab]);
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + ORDERS_PAGE - 1);
  if (error) throw new Error("orders read failed", { cause: error });
  return data;
}

/** One order with its customer and every try at paying. */
export async function getOrder(id: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("orders")
    .select(
      `id, status, total_price, deposit_amount, expires_at, paid_at, created_at,
      cancelled_at, cancelled_by, cancel_reason, ${CAR}, ${CUSTOMER},
      payments(id, status, amount, refund_due, refund_error, refunded_at,
        refund_reference, transaction_ref, created_at)` as const,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("order read failed", { cause: error });
  return data;
}
