import { connection, NextResponse } from "next/server";
import { settle, type SettleResult } from "@/lib/orders/settle";
import { paymentProvider } from "@/lib/payments";

/**
 * What VNPay wants to hear. 00 and 02 end it; anything else makes it send the
 * same message again, up to ten times, five minutes apart.
 */
const ANSWERS: Record<SettleResult, [code: string, message: string]> = {
  paid: ["00", "Confirm Success"],
  refund_due: ["00", "Confirm Success"],
  failed: ["00", "Confirm Success"],
  already: ["02", "Order already confirmed"],
  not_found: ["01", "Order not found"],
  amount_mismatch: ["04", "Invalid amount"],
};

const answer = (RspCode: string, Message: string) =>
  NextResponse.json({ RspCode, Message });

/** VNPay's IPN: the one message that records a payment. It comes as a GET. */
export async function GET(request: Request) {
  // Without this the build answers once, before any keys are set, and keeps it.
  await connection();
  try {
    const provider = paymentProvider();
    const outcome = provider?.verify(new URL(request.url).searchParams);
    if (!provider || !outcome) return answer("97", "Invalid signature");
    return answer(...ANSWERS[await settle(provider.name, outcome)]);
  } catch (error) {
    console.error("vnpay ipn failed", error);
    return answer("99", "Unknown error");
  }
}
