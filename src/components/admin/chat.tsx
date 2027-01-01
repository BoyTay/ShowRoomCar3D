"use client";

import { useTranslations } from "next-intl";
import { startTransition, useTransition } from "react";
import {
  markCustomerSeen,
  replyToChat,
  settleChat,
} from "@/app/[locale]/admin/chats/actions";
import { Thread } from "@/components/chat/thread";
import {
  useLiveMessages,
  useMessageEvents,
} from "@/components/chat/use-live-messages";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import type { ChatMessage } from "@/lib/chat/messages";
import { useToast } from "./toaster";

/** Keeps the list of conversations up to date while it is open. */
export function LiveChats() {
  const router = useRouter();
  useMessageEvents(null, true, () => startTransition(() => router.refresh()));
  return null;
}

export function StaffThread({
  conversation,
  initial,
}: {
  conversation: string;
  initial: ChatMessage[];
}) {
  const t = useTranslations("AdminChats");
  const say = useToast();
  const [pending, startSettling] = useTransition();
  const { messages, failed, reload } = useLiveMessages(
    conversation,
    true,
    initial,
  );
  const all = messages ?? initial;
  const last = all.findLast((m) => m.sender_type === "customer")?.created_at;
  // Theirs is the last word: an answer may be due.
  const due = all.at(-1)?.sender_type === "customer";

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex h-[min(38rem,calc(100dvh-16rem))] min-h-80 w-full flex-col overflow-hidden rounded-lg border">
        <Thread
          side="staff"
          messages={all}
          failed={failed}
          empty={t("noMessages")}
          onSend={async (content) => {
            const result = await replyToChat({
              conversation,
              content,
              seen: last ?? null,
            });
            if (!result.ok) return result.error;
            await reload();
            return null;
          }}
          onSeen={(newest) => markCustomerSeen(conversation, newest)}
        />
      </div>
      {due && last ? (
        <Button
          variant="outline"
          size="sm"
          loading={pending}
          onClick={() =>
            startSettling(async () => {
              const ok = await settleChat(conversation, last);
              say(
                ok
                  ? { text: t("settled") }
                  : { error: true, text: t("notSettled") },
              );
            })
          }
        >
          {t("settle")}
        </Button>
      ) : null}
    </div>
  );
}
