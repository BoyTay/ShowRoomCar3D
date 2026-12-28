import "server-only";
import { paymentProvider } from "@/lib/payments";
import type { PaymentProvider } from "@/lib/payments/provider";
import { createAdminSupabase } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

/**
 * `nothing`: no refund is due, or another request is on it. `closed`: no
 * gateway is connected; the refund stays due.
 */
export type RefundResult = "refunded" | "refused" | "nothing" | "closed";

export type RefundActor = { id: string; by: "customer" | "staff"; ip: string };

/** Shown to staff when the gateway did not answer, or said something odd. */
const NO_ANSWER = "no_answer";

/** The gateway's number of a payment, from what it told us about it. */
function transactionNo(raw: Json): string {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return "";
  return String(raw.vnp_TransactionNo ?? "");
}

/** Sends one refund that is due, and records what the gateway said. */
export async function refundPayment(
  paymentId: string,
  actor: RefundActor,
  provider: PaymentProvider | null = paymentProvider(),
): Promise<RefundResult> {
  if (!provider) return "closed";
  const db = createAdminSupabase();
  const { data: payment, error } = await db
    .rpc("begin_refund", { p_payment: paymentId })
    .maybeSingle();
  if (error) throw new Error("begin_refund failed", { cause: error });
  if (!payment) return "nothing";

  let outcome: { error: string | null; payload: Record<string, string> };
  try {
    outcome = await provider.refund({
      ref: payment.transaction_ref,
      amount: payment.amount,
      createdAt: new Date(payment.created_at),
      transactionNo: transactionNo(payment.raw),
      by: actor.by,
      ip: actor.ip,
    });
  } catch (cause) {
    console.error(`refund ${payment.transaction_ref} got no answer`, cause);
    outcome = { error: NO_ANSWER, payload: {} };
  }
  // If this fails the refund stays due; asking the gateway again is safe.
  const { error: unsaved } = await db.rpc("finish_refund", {
    p_payment: payment.id,
    p_actor: actor.id,
    // The generated type leaves out that it may be null.
    p_error: outcome.error as string,
    p_payload: outcome.payload,
  });
  if (unsaved) throw new Error("finish_refund failed", { cause: unsaved });
  return outcome.error === null ? "refunded" : "refused";
}

/** Records a refund staff made outside the website. False: none to record. */
export async function recordRefund(
  paymentId: string,
  actorId: string,
  reference: string,
): Promise<boolean> {
  const { data, error } = await createAdminSupabase().rpc("record_refund", {
    p_payment: paymentId,
    p_actor: actorId,
    p_reference: reference,
  });
  if (error) throw new Error("record_refund failed", { cause: error });
  return data;
}

/** Sends every refund due on an order. True when none is left. */
export async function refundOrder(
  orderId: string,
  actor: RefundActor,
): Promise<boolean> {
  const { data, error } = await createAdminSupabase()
    .from("payments")
    .select("id")
    .eq("order_id", orderId)
    .eq("refund_due", true);
  if (error) throw new Error("payments read failed", { cause: error });
  const results = await Promise.all(
    data.map((p) => refundPayment(p.id, actor)),
  );
  return results.every((result) => result === "refunded");
}
