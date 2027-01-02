"use client";

import { useLocale } from "next-intl";
import { useState } from "react";
import { askBot } from "@/app/[locale]/bot-actions";
import { type ChatMessage, SHOWN_MESSAGES } from "@/lib/chat/messages";

type Turn = { from: "customer" | "bot"; text: string };

/** Who the customer last said yes to, or "no". Another provider asks again. */
const KEY = "chatbot-ai";

const written = (from: "customer" | "bot", content: string): ChatMessage => {
  const now = new Date().toISOString();
  return {
    id: `${from}:${now}`,
    sender_type: from,
    content,
    created_at: now,
    read_at: from === "bot" ? now : null,
  };
};

/** The conversation with the assistant. Guests keep it until they leave the page. */
export function useBotChat(signedIn: boolean, provider: string | null) {
  const locale = useLocale();
  const [messages, setMessages] = useState<ChatMessage[] | null>(
    signedIn ? null : [],
  );
  /** Whether questions may go to the language model; null: not asked yet. */
  const [model, setModel] = useState<boolean | null>(provider ? null : false);
  /**
   * What goes along with the next question. Only from this visit and since the
   * customer agreed: nothing written before the yes is sent.
   */
  const [context, setContext] = useState<Turn[]>([]);
  const [handoff, setHandoff] = useState<string | null>(null);

  /** On opening the chat: the choice made before, and earlier messages. */
  const start = async () => {
    if (provider) {
      try {
        const choice = localStorage.getItem(KEY);
        if (choice === provider) setModel(true);
        else if (choice === "no") setModel(false);
      } catch {
        // Storage is blocked: the question is asked on every page load.
      }
    }
    if (messages) return;
    try {
      const { createBrowserSupabase } = await import("@/lib/supabase/client");
      const { data } = await createBrowserSupabase()
        .from("conversations")
        .select("messages(id, sender_type, content, created_at, read_at)")
        .eq("kind", "bot")
        .order("created_at")
        .order("created_at", { referencedTable: "messages", ascending: false })
        .limit(1)
        .limit(SHOWN_MESSAGES, { referencedTable: "messages" })
        .throwOnError();
      const earlier = (data[0]?.messages ?? []).toReversed();
      setMessages((now) => now ?? earlier);
    } catch (error) {
      // New questions work without the old ones.
      console.warn("bot chat not read", error);
      setMessages((now) => now ?? []);
    }
  };

  const choose = (yes: boolean) => {
    setModel(yes);
    setContext([]);
    try {
      localStorage.setItem(KEY, yes && provider ? provider : "no");
    } catch {
      // Kept until the page is left.
    }
  };

  const ask = async (question: string) => {
    const result = await askBot({
      question,
      history: context,
      model: model === true,
      locale,
    });
    if (!result.ok) return result.error;
    setMessages((now) => [
      ...(now ?? []),
      written("customer", question),
      written("bot", result.text),
    ]);
    if (model)
      setContext((now) =>
        [
          ...now,
          { from: "customer" as const, text: question },
          { from: "bot" as const, text: result.text },
        ].slice(-6),
      );
    setHandoff(result.handoff ? question : null);
    return null;
  };

  return { messages, model, handoff, start, choose, ask };
}
