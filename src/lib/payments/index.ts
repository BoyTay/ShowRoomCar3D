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

/** The visitor's address, which VNPay asks for. */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
}
