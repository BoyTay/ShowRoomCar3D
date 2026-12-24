import "server-only";
import { expireCarStatus } from "@/lib/catalog/cache";
import { paymentProvider } from "@/lib/payments";
import type { PaymentOutcome } from "@/lib/payments/provider";
import { createAdminSupabase } from "@/lib/supabase/admin";

export type SettleResult =
  | "not_found"
  | "amount_mismatch"
  | "already"
  | "paid"
  | "refund_due"
  | "failed";

/** Records a checked message from the gateway (see settle_payment in the database). */
export async function settle(
  provider: string,
  outcome: PaymentOutcome,
): Promise<SettleResult> {
  const { data, error } = await createAdminSupabase()
    .rpc("settle_payment", {
      p_provider: provider,
      p_ref: outcome.ref,
      p_amount: outcome.amount,
      p_success: outcome.success,
      p_event: outcome.eventId,
      p_payload: outcome.payload,
    })
    .single();
  if (error) throw new Error("settle_payment failed", { cause: error });
  const result = data.result as SettleResult;
  if (result === "paid") expireCarStatus(data.car_id);
  if (result === "refund_due" || result === "amount_mismatch") {
    console.warn(`payment ${outcome.ref}: ${result}`);
  }
  return result;
}

/** More than this many tries on one order are not looked up again. */
const LOOKUPS = 3;

/**
 * Asks the gateway about an order's unanswered payments. For when its own
 * message is late or cannot reach us, as on a developer's machine.
 */
export async function reconcileOrder(
  orderId: string,
  ip: string,
): Promise<void> {
  const provider = paymentProvider();
  if (!provider) return;
  const { data, error } = await createAdminSupabase()
    .from("payments")
    .select("transaction_ref, created_at")
    .eq("order_id", orderId)
    .eq("provider", provider.name)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(LOOKUPS);
  if (error) throw new Error("payments read failed", { cause: error });
  await Promise.all(
    data.map(async (payment) => {
      const outcome = await provider.query({
        ref: payment.transaction_ref,
        createdAt: new Date(payment.created_at),
        ip,
      });
      if (outcome) await settle(provider.name, outcome);
    }),
  );
}
