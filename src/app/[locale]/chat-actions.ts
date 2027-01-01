"use server";

import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { MAX_MESSAGE } from "@/lib/chat/messages";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";

type Db = ReturnType<typeof createAdminSupabase>;

const text = z.string().trim().min(1).max(MAX_MESSAGE);

async function findChat(db: Db, userId: string): Promise<string | undefined> {
  const { data } = await db
    .from("conversations")
    .select("id")
    .eq("customer_id", userId)
    .eq("kind", "staff")
    .order("created_at")
    .limit(1)
    .throwOnError();
  return data[0]?.id;
}

async function openChat(db: Db, userId: string): Promise<string> {
  const known = await findChat(db, userId);
  if (known) return known;
  const { data, error } = await db
    .from("conversations")
    .insert({ customer_id: userId, kind: "staff" })
    .select("id")
    .single();
  if (!error) return data.id;
  // Opened in another tab at the same moment.
  const other = error.code === "23505" && (await findChat(db, userId));
  if (!other) throw error;
  return other;
}

export type SendResult =
  | { ok: true; conversation: string }
  | { ok: false; error: "too_fast" | "failed" };

/** A customer writes to the showroom. `path` is where to return after signing in again. */
export async function sendMessage(
  content: string,
  path: string,
): Promise<SendResult> {
  const user = await requireCustomer(String(path));
  const message = text.safeParse(content);
  if (!message.success) return { ok: false, error: "failed" };
  if (!(await allow("chat", user.id)) || !(await allow("chatHour", user.id)))
    return { ok: false, error: "too_fast" };
  const db = createAdminSupabase();
  try {
    const conversation = await openChat(db, user.id);
    await db
      .from("messages")
      .insert({
        conversation_id: conversation,
        sender_type: "customer",
        sender_id: user.id,
        content: message.data,
      })
      .throwOnError();
    // After the message: replyToChat() relies on this order.
    await db
      .from("conversations")
      .update({ status: "open" })
      .eq("id", conversation)
      .throwOnError();
    return { ok: true, conversation };
  } catch (error) {
    console.error("sendMessage failed", error);
    return { ok: false, error: "failed" };
  }
}

/** Marks the showroom's messages as seen, up to the newest one shown. */
export async function markChatSeen(newest: string): Promise<boolean> {
  const until = z.iso.datetime({ offset: true }).safeParse(newest);
  if (!until.success) return false;
  const user = await requireCustomer("/");
  if (!(await allow("notification", user.id))) return false;
  const db = createAdminSupabase();
  try {
    const conversation = await findChat(db, user.id);
    if (!conversation) return false;
    await db
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversation)
      .neq("sender_type", "customer")
      .is("read_at", null)
      .lte("created_at", until.data)
      .throwOnError();
    return true;
  } catch (error) {
    console.error("markChatSeen failed", error);
    return false;
  }
}
