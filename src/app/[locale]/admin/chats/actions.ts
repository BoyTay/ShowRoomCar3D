"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { staffOrNull } from "@/lib/admin/catalog-action";
import { MAX_MESSAGE } from "@/lib/chat/messages";
import { createAdminSupabase } from "@/lib/supabase/admin";

type Db = ReturnType<typeof createAdminSupabase>;

const id = z.uuid();
const instant = z.iso.datetime({ offset: true });
const reply = z.object({
  conversation: id,
  content: z.string().trim().min(1).max(MAX_MESSAGE),
  seen: instant.nullable(),
});

async function isStaffChat(db: Db, conversation: string): Promise<boolean> {
  const { data } = await db
    .from("conversations")
    .select("id")
    .eq("id", conversation)
    .eq("kind", "staff")
    .maybeSingle()
    .throwOnError();
  return data !== null;
}

const markSeen = (db: Db, conversation: string, until: string) =>
  db
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversation)
    .eq("sender_type", "customer")
    .is("read_at", null)
    .lte("created_at", until)
    .throwOnError();

/**
 * Takes the conversation off the waiting list, unless the customer wrote
 * something nobody has seen. Closing comes first and the check second: a
 * message that arrives in between opens it again itself.
 */
async function settle(db: Db, conversation: string, staff: string) {
  await db
    .from("conversations")
    .update({ status: "closed", staff_id: staff })
    .eq("id", conversation)
    .throwOnError();
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversation)
    .eq("sender_type", "customer")
    .is("read_at", null)
    .throwOnError();
  if (count)
    await db
      .from("conversations")
      .update({ status: "open" })
      .eq("id", conversation)
      .throwOnError();
}

export type ReplyResult =
  | { ok: true; conversation: string }
  | { ok: false; error: "forbidden" | "failed" };

/** `seen` is the newest customer message on the writer's screen. */
export async function replyToChat(
  request: z.infer<typeof reply>,
): Promise<ReplyResult> {
  const staff = await staffOrNull();
  if (!staff) return { ok: false, error: "forbidden" };
  const parsed = reply.safeParse(request);
  if (!parsed.success) return { ok: false, error: "failed" };
  const { conversation, content, seen } = parsed.data;
  const db = createAdminSupabase();
  try {
    if (!(await isStaffChat(db, conversation)))
      return { ok: false, error: "failed" };
    await db
      .from("messages")
      .insert({
        conversation_id: conversation,
        sender_type: "staff",
        sender_id: staff.id,
        content,
      })
      .throwOnError();
    if (seen) await markSeen(db, conversation, seen);
    await settle(db, conversation, staff.id);
  } catch (error) {
    console.error("replyToChat failed", error);
    return { ok: false, error: "failed" };
  }
  refresh();
  return { ok: true, conversation };
}

/** For a last "thank you" that needs no answer. */
export async function settleChat(
  conversation: string,
  seen: string,
): Promise<boolean> {
  const staff = await staffOrNull();
  if (!staff) return false;
  const parsed = id.safeParse(conversation);
  const until = instant.safeParse(seen);
  if (!parsed.success || !until.success) return false;
  const db = createAdminSupabase();
  try {
    if (!(await isStaffChat(db, parsed.data))) return false;
    await markSeen(db, parsed.data, until.data);
    await settle(db, parsed.data, staff.id);
  } catch (error) {
    console.error("settleChat failed", error);
    return false;
  }
  refresh();
  return true;
}

export async function markCustomerSeen(
  conversation: string,
  newest: string,
): Promise<boolean> {
  if (!(await staffOrNull())) return false;
  const parsed = id.safeParse(conversation);
  const until = instant.safeParse(newest);
  if (!parsed.success || !until.success) return false;
  const db = createAdminSupabase();
  try {
    if (!(await isStaffChat(db, parsed.data))) return false;
    await markSeen(db, parsed.data, until.data);
    return true;
  } catch (error) {
    console.error("markCustomerSeen failed", error);
    return false;
  }
}
