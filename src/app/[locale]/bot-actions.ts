"use server";

import { hasLocale } from "next-intl";
import { headers } from "next/headers";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { needsConsent } from "@/lib/auth/consent";
import { getCurrentUser } from "@/lib/auth/current-user";
import { MAX_QUESTION } from "@/lib/chat/messages";
import { readKnowledge } from "@/lib/chatbot/answer";
import { askModel } from "@/lib/chatbot/model";
import { clientIp } from "@/lib/client-ip";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";

const asked = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION),
  /** What was said before, for "and that one?". It only ever misleads its own sender. */
  history: z
    .array(
      z.object({
        from: z.enum(["customer", "bot"]),
        text: z.string().min(1).max(4000),
      }),
    )
    .max(6),
  /** The customer agreed to send the question to the language model. */
  model: z.boolean(),
  locale: z.string().refine((value) => hasLocale(routing.locales, value)),
});

export type BotResult =
  | { ok: true; text: string; handoff: boolean }
  | { ok: false; error: "too_fast" | "failed" };

/** Keeps a signed-in customer's questions and answers, for them to read later. */
async function remember(
  userId: string,
  question: string,
  askedAt: string,
  answer: { text: string; handoff: boolean },
) {
  const db = createAdminSupabase();
  const known = await db
    .from("conversations")
    .select("id")
    .eq("customer_id", userId)
    .eq("kind", "bot")
    .order("created_at")
    .limit(1)
    .throwOnError();
  const status = answer.handoff ? "handed_off" : "open";
  let id = known.data[0]?.id;
  if (id)
    await db
      .from("conversations")
      .update({ status })
      .eq("id", id)
      .throwOnError();
  else
    id = (
      await db
        .from("conversations")
        .insert({ customer_id: userId, kind: "bot", status })
        .select("id")
        .single()
        .throwOnError()
    ).data.id;
  const now = new Date().toISOString();
  await db
    .from("messages")
    .insert([
      {
        conversation_id: id,
        sender_type: "customer",
        sender_id: userId,
        content: question,
        created_at: askedAt,
        read_at: askedAt,
      },
      {
        conversation_id: id,
        sender_type: "bot",
        sender_id: null,
        content: answer.text,
        created_at: now,
        read_at: now,
      },
    ])
    .throwOnError();
}

/** Anyone asks the assistant, signed in or not. It reads public data and changes nothing. */
export async function askBot(input: unknown): Promise<BotResult> {
  const parsed = asked.safeParse(input);
  if (!parsed.success) return { ok: false, error: "failed" };
  const { question, history, model } = parsed.data;
  const locale = parsed.data.locale as (typeof routing.locales)[number];
  const askedAt = new Date().toISOString();

  const user = await getCurrentUser();
  if (user && (user.role !== "customer" || needsConsent(user.profile)))
    return { ok: false, error: "failed" };
  const who = user?.id ?? clientIp(await headers());
  if (!(await allow("bot", who)) || !(await allow("botDay", who)))
    return { ok: false, error: "too_fast" };

  try {
    const knowledge = await readKnowledge(locale);
    const talk = [...history.map(({ text }) => text), question].join("\n");
    const answers = history.flatMap(({ from, text }) =>
      from === "bot" ? [text] : [],
    );
    const written =
      model && (await allow("botModel", who))
        ? await askModel(
            question,
            history,
            knowledge.facts(question, answers, talk),
            locale,
          )
        : null;
    const answer = written
      ? { ...written, text: knowledge.withStatus(written.text) }
      : knowledge.prepared(question);
    if (user)
      await remember(user.id, question, askedAt, answer).catch((error) =>
        console.error("bot chat not kept", error),
      );
    return { ok: true, ...answer };
  } catch (error) {
    console.error("askBot failed", error);
    return { ok: false, error: "failed" };
  }
}
