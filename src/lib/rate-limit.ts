import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { clientIp } from "@/lib/client-ip";
import { serverEnv } from "@/lib/env.server";
import { createAdminSupabase } from "@/lib/supabase/admin";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * How many tries in how many seconds. Phones on one network often share an
 * address, so the limits per address are wide and those per account narrow.
 */
const RULES = {
  /** Wrong passwords for one email from one address: a login that works clears it. */
  login: [10, 15 * MINUTE],
  loginAddress: [100, 15 * MINUTE],
  /** Letters to one mailbox: sign-up, confirmation, password reset. */
  mail: [5, HOUR],
  mailAddress: [30, HOUR],
  password: [10, HOUR],
  profile: [30, 10 * MINUTE],
  erasure: [20, HOUR],
  favorite: [60, MINUTE],
  config: [30, MINUTE],
  /** Marking them as seen. */
  notification: [60, MINUTE],
  /** Starting to pay, for a new order or a waiting one. */
  deposit: [20, HOUR],
  /** Apart from `deposit`: having paid a lot must not keep anyone from cancelling. */
  orderCancel: [20, HOUR],
  orderCheck: [30, MINUTE],
  inquiry: [5, HOUR],
  inquiryAddress: [30, HOUR],
  /** Messages of one customer: a fast writer fits, a script does not. */
  chat: [20, MINUTE],
  chatHour: [200, HOUR],
  /** Questions to the chatbot, per account or, for guests, per address. */
  bot: [20, MINUTE],
  botDay: [300, DAY],
  /** Those the language model answers: nobody uses up the day's quota alone. */
  botModel: [25, DAY],
  booking: [20, HOUR],
  bookingCancel: [20, HOUR],
  /** Far above what a person does: stops a script on a stolen staff account. */
  staff: [300, MINUTE],
} as const satisfies Record<string, readonly [max: number, seconds: number]>;

export type RateRule = keyof typeof RULES;

/** Hashed with a secret: the table holds no readable email or address. */
function keyOf(rule: RateRule, who: string): string {
  const hash = createHmac("sha256", serverEnv().SUPABASE_SECRET_KEY)
    .update(`${rule}:${who}`)
    .digest("hex");
  return `${rule}:${hash}`;
}

/**
 * Counts one try by `who`, and says whether it may go on. When the count itself
 * fails the visitor goes on: a fault here must not close the shop.
 */
export async function allow(rule: RateRule, who: string): Promise<boolean> {
  const [max, seconds] = RULES[rule];
  try {
    const { data, error } = await createAdminSupabase().rpc("take_rate_limit", {
      p_key: keyOf(rule, who),
      p_max: max,
      p_seconds: seconds,
    });
    if (error) throw new Error(error.message, { cause: error });
    if (data === false) console.warn(`rate limit reached: ${rule}`);
    return data !== false;
  } catch (error) {
    console.error("rate limit not counted", error);
    return true;
  }
}

const address = async () => clientIp(await headers());
const loginPair = (email: string, ip: string) => `${email.toLowerCase()} ${ip}`;

export async function allowLogin(email: string): Promise<boolean> {
  const ip = await address();
  const both = await Promise.all([
    allow("loginAddress", ip),
    allow("login", loginPair(email, ip)),
  ]);
  return both.every(Boolean);
}

/** After the right password: earlier slips no longer count. */
export async function clearLogin(email: string): Promise<void> {
  try {
    const { error } = await createAdminSupabase()
      .from("rate_limits")
      .delete()
      .eq("key", keyOf("login", loginPair(email, await address())));
    if (error) throw new Error(error.message, { cause: error });
  } catch (error) {
    console.error("rate limit not cleared", error);
  }
}

/** Before anything that sends a letter to `email`. */
export async function allowMail(email: string): Promise<boolean> {
  const both = await Promise.all([
    allow("mailAddress", await address()),
    allow("mail", email.toLowerCase()),
  ]);
  return both.every(Boolean);
}

/** A question sent with the contact form. */
export async function allowInquiry(email: string): Promise<boolean> {
  const both = await Promise.all([
    allow("inquiryAddress", await address()),
    allow("inquiry", email.toLowerCase()),
  ]);
  return both.every(Boolean);
}
