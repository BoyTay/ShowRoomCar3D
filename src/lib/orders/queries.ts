import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicSupabase } from "@/lib/supabase/public";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  DEFAULT_DEPOSIT_RATE,
  DEFAULT_HOLD_MINUTES,
  DEFAULT_MAX_DEPOSIT,
} from "./state";

/** Expired when an admin changes the deposit rules. */
export const DEPOSIT_SETTINGS_TAG = "deposit-settings";

const ORDER =
  `id, status, total_price, deposit_amount, expires_at, paid_at, created_at,
  cancelled_by, cancel_reason,
  car:cars(id, slug, year, thumbnail_url, model:car_models(name, brand:brands(name))),
  payments(id, status, amount, refund_due, refund_reference, created_at)` as const;

/** The customer's own orders, newest first. Staff may read all of them, hence the filter. */
export async function listMyOrders(userId: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("orders")
    .select(ORDER)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("orders read failed", { cause: error });
  return data;
}

export type MyOrder = Awaited<ReturnType<typeof listMyOrders>>[number];

export async function getMyOrder(
  userId: string,
  id: string,
): Promise<MyOrder | null> {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("orders")
    .select(ORDER)
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("order read failed", { cause: error });
  return data;
}

/** The customer's order on this car that still waits for its payment. */
export async function getMyPendingOrder(
  userId: string,
  carId: string,
): Promise<string | null> {
  const db = await createServerSupabase();
  const { data } = await db
    .from("orders")
    .select("id")
    .eq("user_id", userId)
    .eq("car_id", carId)
    .eq("status", "pending_payment")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data?.id ?? null;
}

/** The deposit rules as an admin set them; the same for everyone. */
export async function getDepositSettings(): Promise<{
  rate: number;
  max: number;
  holdMinutes: number;
}> {
  "use cache";
  cacheLife("minutes");
  cacheTag(DEPOSIT_SETTINGS_TAG);
  const { data } = await createPublicSupabase()
    .from("app_settings")
    .select("key, value")
    .in("key", ["deposit_rate", "max_deposit", "hold_minutes"]);
  const value = (key: string, fallback: number) =>
    Number(data?.find((row) => row.key === key)?.value ?? fallback);
  return {
    rate: value("deposit_rate", DEFAULT_DEPOSIT_RATE),
    max: value("max_deposit", DEFAULT_MAX_DEPOSIT),
    holdMinutes: value("hold_minutes", DEFAULT_HOLD_MINUTES),
  };
}

/** "Solvane Aria GT 2025"; null once the showroom hid the car. */
export function orderCarName({
  car,
}: {
  car: {
    year: number;
    model: { name: string; brand: { name: string } | null } | null;
  } | null;
}): string | null {
  return car?.model
    ? `${car.model.brand?.name ?? ""} ${car.model.name} ${car.year}`.trim()
    : null;
}
