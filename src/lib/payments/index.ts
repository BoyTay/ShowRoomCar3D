import "server-only";
import { vnpayEnv } from "@/lib/env.server";
import type { PaymentProvider } from "./provider";
import { vnpayProvider } from "./vnpay";

/** The gateway in use; null until its keys are set, which keeps deposits closed. */
export function paymentProvider(): PaymentProvider | null {
  const { tmnCode, hashSecret, payUrl, apiUrl } = vnpayEnv();
  if (!tmnCode || !hashSecret) return null;
  return vnpayProvider({ tmnCode, hashSecret, payUrl, apiUrl });
}
