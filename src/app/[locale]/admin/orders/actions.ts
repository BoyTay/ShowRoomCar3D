"use server";

import { refresh, updateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { auditOrFailed, staffOrNull } from "@/lib/admin/catalog-action";
import { hasRole } from "@/lib/auth/roles";
import { expireCarStatus } from "@/lib/catalog/cache";
import { DEPOSIT_SETTINGS_TAG } from "@/lib/orders/queries";
import { recordRefund, refundOrder, refundPayment } from "@/lib/orders/refund";
import { clientIp } from "@/lib/client-ip";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

export type OrderError =
  | "forbidden"
  | "invalid"
  | "closed"
  | "refund_refused"
  | "refund_busy"
  | "gateway_off"
  | "failed";
/** `done` is the message to show: AdminOrders.done. */
export type OrderResult =
  | {
      ok: true;
      done:
        | "cancelled"
        | "cancelled_refunded"
        | "cancelled_refund_failed"
        | "completed"
        | "refunded"
        | "refund_recorded";
    }
  | { ok: false; error: OrderError };

const failed = (action: string, error: unknown): OrderResult => {
  console.error(`${action} failed`, error);
  return { ok: false, error: "failed" };
};

const cancelInput = z.object({
  orderId: z.uuid(),
  reason: z.string().trim().min(1).max(500),
});

/** The showroom calls an order off. A paid deposit goes back at once. */
export async function cancelByShowroom(input: {
  orderId: string;
  reason: string;
}): Promise<OrderResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  const parsed = cancelInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { orderId, reason } = parsed.data;

  const { data, error } = await createAdminSupabase()
    .rpc("cancel_order", {
      p_order: orderId,
      p_actor: user.id,
      p_by: "showroom",
      p_reason: reason,
    })
    .single();
  if (error) return failed("cancelByShowroom", error);
  refresh();
  if (data.result !== "cancelled") return { ok: false, error: "closed" };
  expireCarStatus(data.car_id);
  if (!data.refund) return { ok: true, done: "cancelled" };

  // The order is cancelled whatever happens here; the refund can be sent again.
  try {
    const refunded = await refundOrder(orderId, {
      id: user.id,
      by: "staff",
      ip: clientIp(await headers()),
    });
    return {
      ok: true,
      done: refunded ? "cancelled_refunded" : "cancelled_refund_failed",
    };
  } catch (error) {
    console.error("refund failed", error);
    return { ok: true, done: "cancelled_refund_failed" };
  }
}

/** Sends a refund that is due: late money, or one the gateway turned down. */
export async function sendRefund(paymentId: string): Promise<OrderResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  if (!z.uuid().safeParse(paymentId).success)
    return { ok: false, error: "invalid" };
  try {
    const result = await refundPayment(paymentId, {
      id: user.id,
      by: "staff",
      ip: clientIp(await headers()),
    });
    refresh();
    if (result === "refunded") return { ok: true, done: "refunded" };
    const errors = {
      refused: "refund_refused",
      nothing: "refund_busy",
      closed: "gateway_off",
    } as const;
    return { ok: false, error: errors[result] };
  } catch (error) {
    return failed("sendRefund", error);
  }
}

const recordInput = z.object({
  paymentId: z.uuid(),
  reference: z.string().trim().min(1).max(100),
});

/** Staff gave the money back themselves, by bank transfer or at VNPay. */
export async function recordManualRefund(input: {
  paymentId: string;
  reference: string;
}): Promise<OrderResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  const parsed = recordInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { paymentId, reference } = parsed.data;
  try {
    const recorded = await recordRefund(paymentId, user.id, reference);
    refresh();
    return recorded
      ? { ok: true, done: "refund_recorded" }
      : { ok: false, error: "refund_busy" };
  } catch (error) {
    return failed("recordManualRefund", error);
  }
}

/** The car changed hands. */
export async function completeOrder(orderId: string): Promise<OrderResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  if (!z.uuid().safeParse(orderId).success)
    return { ok: false, error: "invalid" };
  const { data, error } = await createAdminSupabase()
    .rpc("complete_order", { p_order: orderId, p_actor: user.id })
    .single();
  if (error) return failed("completeOrder", error);
  refresh();
  if (data.result !== "completed") return { ok: false, error: "closed" };
  expireCarStatus(data.car_id);
  return { ok: true, done: "completed" };
}

const settingsInput = z.object({
  percent: z.coerce.number().int().min(1).max(50),
  /** The ceiling, in millions of VND. */
  max: z.coerce.number().int().min(1).max(1000),
  minutes: z.coerce.number().int().min(5).max(60),
});

export type SettingsState = ActionResult<
  "forbidden" | "invalid" | "failed"
> | null;

/** Admins only. Orders already placed keep their amount and their time. */
export async function saveDepositSettings(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const user = await staffOrNull();
  if (!user || !hasRole(user.role, "admin"))
    return { ok: false, error: "forbidden" };
  const parsed = settingsInput.safeParse({
    percent: formData.get("percent"),
    max: formData.get("max"),
    minutes: formData.get("minutes"),
  });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { percent, max, minutes } = parsed.data;

  // Session client: the database checks the role as well.
  const db = await createServerSupabase();
  const { error } = await db.from("app_settings").upsert([
    { key: "deposit_rate", value: percent / 100, updated_by: user.id },
    { key: "max_deposit", value: max * 1_000_000, updated_by: user.id },
    { key: "hold_minutes", value: minutes, updated_by: user.id },
  ]);
  if (error) {
    console.error("saveDepositSettings failed", error);
    return { ok: false, error: "failed" };
  }
  updateTag(DEPOSIT_SETTINGS_TAG);
  const audit = await auditOrFailed({
    actorId: user.id,
    action: "settings.deposit",
    entity: "app_settings",
    details: { percent, max, minutes },
  });
  if (audit) return { ok: false, error: "failed" };
  refresh();
  return { ok: true };
}
