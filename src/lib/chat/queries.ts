import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import { type ChatMessage, SHOWN_MESSAGES } from "./messages";

/** `open` while a customer waits for an answer, `closed` once there is none to give. */
export const CHAT_TABS = ["open", "closed"] as const;
export type ChatTab = (typeof CHAT_TABS)[number];
export const CHATS_PAGE = 20;

/** The signed-in customer's conversation with the showroom, and how much is new in it. */
export async function readMyChat(
  userId: string,
): Promise<{ id: string; unread: number } | null> {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("conversations")
    .select("id, messages(count)")
    .eq("customer_id", userId)
    .eq("kind", "staff")
    .neq("messages.sender_type", "customer")
    .is("messages.read_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) {
    // The button is on every page: without its number the page still works.
    console.error("own chat read failed", error);
    return null;
  }
  return data && { id: data.id, unread: data.messages[0]?.count ?? 0 };
}

const CUSTOMER =
  "customer:profiles!conversations_customer_id_fkey(full_name, email, phone)" as const;

/** One page of a tab: the longest waiting first, answered ones latest first. */
export async function listChats(tab: ChatTab, page: number) {
  const db = await createServerSupabase();
  const from = (page - 1) * CHATS_PAGE;
  const { data, error } = await db
    .from("conversations")
    .select(
      `id, updated_at, ${CUSTOMER}, messages(sender_type, content, created_at)`,
    )
    .eq("kind", "staff")
    .eq("status", tab)
    .order("updated_at", { ascending: tab === "open" })
    .order("id")
    .order("created_at", { referencedTable: "messages", ascending: false })
    .limit(1, { referencedTable: "messages" })
    .range(from, from + CHATS_PAGE - 1);
  if (error) throw new Error("chats read failed", { cause: error });
  return data;
}

export async function countChats(tab: ChatTab): Promise<number> {
  const db = await createServerSupabase();
  const { count, error } = await db
    .from("conversations")
    .select("id", { count: "exact", head: true })
    .eq("kind", "staff")
    .eq("status", tab);
  if (error) throw new Error("chats count failed", { cause: error });
  return count ?? 0;
}

/** For staff: a conversation with its latest messages, oldest first. */
export async function readChat(id: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("conversations")
    .select(
      `id, status, ${CUSTOMER}, messages(id, sender_type, content, created_at, read_at)`,
    )
    .eq("id", id)
    .eq("kind", "staff")
    .order("created_at", { referencedTable: "messages", ascending: false })
    .limit(SHOWN_MESSAGES, { referencedTable: "messages" })
    .maybeSingle();
  if (error) throw new Error("chat read failed", { cause: error });
  return (
    data && { ...data, messages: data.messages.toReversed() as ChatMessage[] }
  );
}
