"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { type ChatMessage, SHOWN_MESSAGES } from "@/lib/chat/messages";

/**
 * Runs `onChange` when the database has new or newly seen messages that this
 * user may read, when the connection is (back) up, and when the visitor comes
 * back to the tab. `conversation` null listens to all of them.
 */
export function useMessageEvents(
  conversation: string | null,
  on: boolean,
  onChange: () => void,
) {
  const changed = useEffectEvent(onChange);
  useEffect(() => {
    if (!on) return;
    let stop = () => {};
    let stopped = false;
    const start = async () => {
      // Not part of the page's own code: most visitors never open the chat.
      const { createBrowserSupabase } = await import("@/lib/supabase/client");
      if (stopped) return;
      const db = createBrowserSupabase();
      const onVisible = () => {
        if (document.visibilityState === "visible") changed();
      };
      document.addEventListener("visibilitychange", onVisible);
      const channel = db.channel(`messages:${conversation ?? "all"}`).on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          ...(conversation && {
            filter: `conversation_id=eq.${conversation}`,
          }),
        },
        () => changed(),
      );
      stop = () => {
        document.removeEventListener("visibilitychange", onVisible);
        void db.removeChannel(channel);
      };
      // The database sends a row only to who may read it: say who this is first.
      await db.realtime.setAuth();
      if (!stopped)
        channel.subscribe((status) => {
          if (status === "SUBSCRIBED" && !stopped) changed();
        });
    };
    start().catch((error) => console.warn("chat not live", error));
    return () => {
      stopped = true;
      stop();
    };
  }, [conversation, on]);
}

/** The latest messages of a conversation, kept up to date. Null until read. */
export function useLiveMessages(
  conversation: string | null,
  on: boolean,
  initial: ChatMessage[] | null = null,
) {
  const [messages, setMessages] = useState(initial);
  const [failed, setFailed] = useState(false);

  const reload = async (id = conversation) => {
    if (!id) return;
    try {
      const { createBrowserSupabase } = await import("@/lib/supabase/client");
      const { data, error } = await createBrowserSupabase()
        .from("messages")
        .select("id, sender_type, content, created_at, read_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: false })
        .limit(SHOWN_MESSAGES);
      if (error) throw error;
      const next = data.toReversed();
      // Two reads may answer in the other order: never go back.
      setMessages((now) =>
        (now?.at(-1)?.created_at ?? "") > (next.at(-1)?.created_at ?? "")
          ? now
          : next,
      );
      setFailed(false);
    } catch (error) {
      console.warn("messages not read", error);
      setFailed(true);
    }
  };
  useMessageEvents(conversation, on && conversation !== null, reload);
  return { messages, failed, reload };
}
