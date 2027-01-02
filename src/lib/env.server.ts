import "server-only";
import { z } from "zod";

const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(16),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/** Server-only secrets, read lazily so `next build` does not need them. */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const result = serverEnvSchema.safeParse({
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  });
  if (!result.success) {
    throw new Error(
      `Invalid server env: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  }
  cached = result.data;
  return cached;
}

/** A variable left empty, as in .env.example, counts as not set. */
const orUnset = (value: unknown) => (value === "" ? undefined : value);
const optional = z.preprocess(orUnset, z.string().optional());
const urlOr = (fallback: string) =>
  z.preprocess(orUnset, z.url().default(fallback));

const vnpayEnvSchema = z.object({
  tmnCode: optional,
  hashSecret: optional,
  // VNPay's test gateway: no real money.
  payUrl: urlOr("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"),
  apiUrl: urlOr("https://sandbox.vnpayment.vn/merchant_webapi/api/transaction"),
});

/**
 * The payment gateway's settings, all optional. Apart from serverEnv: car
 * pages ask for them, also where the other secrets are not set (previews).
 */
export const vnpayEnv = () =>
  vnpayEnvSchema.parse({
    tmnCode: process.env.VNPAY_TMN_CODE,
    hashSecret: process.env.VNPAY_HASH_SECRET,
    payUrl: process.env.VNPAY_PAY_URL,
    apiUrl: process.env.VNPAY_API_URL,
  });

const chatbotEnvSchema = z.object({
  key: optional,
  // Any service that speaks the same language as OpenAI's chat completions.
  url: urlOr("https://api.groq.com/openai/v1/chat/completions"),
  // Separated by commas. The next one is asked when a quota is used up: Groq
  // counts each model apart.
  models: z.preprocess(
    orUnset,
    z
      .string()
      .default("openai/gpt-oss-120b,openai/gpt-oss-20b")
      .transform((list) => list.split(",").map((name) => name.trim())),
  ),
  /** Shown to the customer, who agrees to send the questions there. */
  provider: z.preprocess(orUnset, z.string().default("Groq")),
});

/** The chatbot's language model. Without a key it has its prepared answers. */
export const chatbotEnv = () =>
  chatbotEnvSchema.parse({
    key: process.env.CHATBOT_API_KEY,
    url: process.env.CHATBOT_API_URL,
    models: process.env.CHATBOT_MODEL,
    provider: process.env.CHATBOT_PROVIDER,
  });
