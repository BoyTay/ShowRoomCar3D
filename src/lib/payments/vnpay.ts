import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PaymentOutcome, PaymentProvider } from "./provider";

// VNPay PAY 2.1.0: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html

const VERSION = "2.1.0";
const TIMEOUT_MS = 10_000;
const OK = "00";
/** Transaction statuses that will not change any more. */
const FINAL = new Set([OK, "02"]);

export type VnpayConfig = {
  tmnCode: string;
  hashSecret: string;
  payUrl: string;
  apiUrl: string;
};

/** Like PHP's urlencode, which VNPay signs with. */
const encode = (value: string) =>
  encodeURIComponent(value)
    .replace(
      /[!'()*~]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    )
    .replace(/%20/g, "+");

/** The parameters as VNPay signs them: sorted by name, empty ones left out. */
export function canonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((key) => params[key] !== "")
    .sort()
    .map((key) => `${encode(key)}=${encode(params[key]!)}`)
    .join("&");
}

export const sign = (data: string, secret: string) =>
  createHmac("sha512", secret).update(data, "utf8").digest("hex");

function sameHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a.toLowerCase()), Buffer.from(b.toLowerCase())];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** yyyyMMddHHmmss in Vietnam, which has no summer time. */
export function vnpayTime(date: Date): string {
  return new Date(date.getTime() + 7 * 3_600_000)
    .toISOString()
    .replace(/\D/g, "")
    .slice(0, 14);
}

const apiResponse = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null()]).transform((v) => `${v ?? ""}`),
);

/** What VNPay signs in every answer of its API, in this order. */
const ANSWER_SIGNED = [
  "vnp_ResponseId",
  "vnp_Command",
  "vnp_ResponseCode",
  "vnp_Message",
  "vnp_TmnCode",
  "vnp_TxnRef",
  "vnp_Amount",
  "vnp_BankCode",
  "vnp_PayDate",
  "vnp_TransactionNo",
  "vnp_TransactionType",
  "vnp_TransactionStatus",
  "vnp_OrderInfo",
];
/** And after those, in the answer about a payment. */
const QUERY_SIGNED = [
  ...ANSWER_SIGNED,
  "vnp_PromotionCode",
  "vnp_PromotionAmount",
];

/** Already asked to give this payment back: as good as a yes. */
const REFUND_ASKED = "94";
/** The transaction status of a refund that was turned down. */
const REFUND_REFUSED = "09";

function outcome(
  payload: Record<string, string>,
  success: boolean,
): PaymentOutcome {
  const ref = payload.vnp_TxnRef ?? "";
  return {
    ref,
    amount: Number(payload.vnp_Amount) / 100,
    success,
    eventId: [
      ref,
      payload.vnp_TransactionNo,
      payload.vnp_TransactionStatus,
    ].join(":"),
    payload,
  };
}

export function vnpayProvider(
  config: VnpayConfig,
  fetchImpl: typeof fetch = fetch,
): PaymentProvider {
  /** Asks VNPay's API. Only an OK is signed for sure, so only that is checked. */
  async function call(
    body: Record<string, string>,
    signed: string,
    answerSigned: string[],
  ): Promise<Record<string, string>> {
    const what = `VNPay ${body.vnp_Command}`;
    const response = await fetchImpl(config.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...body,
        vnp_SecureHash: sign(signed, config.hashSecret),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`${what}: HTTP ${response.status}`);
    const answer = apiResponse.parse(await response.json());
    const data = answerSigned.map((key) => answer[key] ?? "").join("|");
    if (
      answer.vnp_ResponseCode === OK &&
      !sameHash(answer.vnp_SecureHash ?? "", sign(data, config.hashSecret))
    ) {
      throw new Error(`${what}: wrong signature`);
    }
    return answer;
  }

  return {
    name: "vnpay",

    payUrl(request) {
      const query = canonicalQuery({
        vnp_Version: VERSION,
        vnp_Command: "pay",
        vnp_TmnCode: config.tmnCode,
        vnp_Amount: String(request.amount * 100),
        vnp_CurrCode: "VND",
        vnp_TxnRef: request.ref,
        vnp_OrderInfo: request.description,
        vnp_OrderType: "other",
        vnp_Locale: request.locale === "vi" ? "vn" : "en",
        vnp_ReturnUrl: request.returnUrl,
        vnp_IpAddr: request.ip,
        vnp_CreateDate: vnpayTime(request.createdAt),
        vnp_ExpireDate: vnpayTime(request.expiresAt),
      });
      const hash = sign(query, config.hashSecret);
      return `${config.payUrl}?${query}&vnp_SecureHash=${hash}`;
    },

    verify(params) {
      const payload: Record<string, string> = {};
      for (const [key, value] of params)
        if (key.startsWith("vnp_")) payload[key] = value;
      const hash = payload.vnp_SecureHash ?? "";
      delete payload.vnp_SecureHash;
      delete payload.vnp_SecureHashType;
      const expected = sign(canonicalQuery(payload), config.hashSecret);
      if (!sameHash(hash, expected)) return null;
      return outcome(
        payload,
        payload.vnp_ResponseCode === OK && payload.vnp_TransactionStatus === OK,
      );
    },

    async query({ ref, createdAt, ip }) {
      const body = {
        vnp_RequestId: randomUUID().replaceAll("-", ""),
        vnp_Version: VERSION,
        vnp_Command: "querydr",
        vnp_TmnCode: config.tmnCode,
        vnp_TxnRef: ref,
        vnp_TransactionDate: vnpayTime(createdAt),
        vnp_CreateDate: vnpayTime(new Date()),
        vnp_IpAddr: ip,
        vnp_OrderInfo: `Truy van ${ref}`,
      };
      const answer = await call(
        body,
        Object.values(body).join("|"),
        QUERY_SIGNED,
      );
      // Anything else (91: no such transaction) means the customer has not
      // paid, or VNPay could not look.
      if (answer.vnp_ResponseCode !== OK) return null;
      if (
        answer.vnp_TxnRef !== ref ||
        !FINAL.has(answer.vnp_TransactionStatus ?? "")
      )
        return null;
      return outcome(answer, answer.vnp_TransactionStatus === OK);
    },

    async refund({ ref, amount, createdAt, transactionNo, by, ip }) {
      const body = {
        vnp_RequestId: randomUUID().replaceAll("-", ""),
        vnp_Version: VERSION,
        vnp_Command: "refund",
        vnp_TmnCode: config.tmnCode,
        vnp_TransactionType: "02",
        vnp_TxnRef: ref,
        vnp_Amount: String(amount * 100),
        vnp_TransactionNo: transactionNo,
        vnp_TransactionDate: vnpayTime(createdAt),
        vnp_CreateBy: by,
        vnp_CreateDate: vnpayTime(new Date()),
        vnp_IpAddr: ip,
        vnp_OrderInfo: `Hoan coc ${ref}`,
      };
      const answer = await call(
        body,
        Object.values(body).join("|"),
        ANSWER_SIGNED,
      );
      const code = answer.vnp_ResponseCode || "99";
      if (code === REFUND_ASKED) return { error: null, payload: answer };
      if (code !== OK) return { error: code, payload: answer };
      if (answer.vnp_TxnRef !== ref) {
        throw new Error("VNPay refund: answer about another payment");
      }
      return {
        error:
          answer.vnp_TransactionStatus === REFUND_REFUSED
            ? REFUND_REFUSED
            : null,
        payload: answer,
      };
    },
  };
}
