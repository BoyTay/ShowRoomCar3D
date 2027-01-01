"use client";

import { IconSend2 } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Textarea } from "@/components/ui/textarea";
import { dayKey, formatDay, formatHour } from "@/lib/bookings/format";
import {
  type ChatMessage,
  lastSeen,
  MAX_MESSAGE,
  type Side,
  unseen,
} from "@/lib/chat/messages";
import { cn } from "@/lib/utils";

type ErrorKey = "too_fast" | "failed" | "forbidden";

/** The messages and the field under them, for either side. */
export function Thread({
  side,
  messages,
  failed,
  empty,
  field,
  onSend,
  onSeen,
}: {
  side: Side;
  messages: ChatMessage[];
  /** The latest messages could not be read. */
  failed: boolean;
  empty: string;
  field?: RefObject<HTMLTextAreaElement | null>;
  /** Null when it was sent. */
  onSend: (content: string) => Promise<ErrorKey | null>;
  onSeen: (newest: string) => Promise<unknown>;
}) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<ErrorKey | null>(null);
  const [pending, startTransition] = useTransition();

  const newest = messages.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [newest]);

  const waiting = unseen(messages, side).at(-1)?.created_at;
  const see = useEffectEvent((until: string) => {
    onSeen(until).catch((e) => console.warn("messages not marked", e));
  });
  useEffect(() => {
    if (!waiting) return;
    const mark = () => {
      if (document.visibilityState === "visible") see(waiting);
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [waiting]);

  const send = () => {
    const content = text.trim();
    if (!content || pending) return;
    startTransition(async () => {
      try {
        const problem = await onSend(content);
        setError(problem);
        // What was typed meanwhile stays.
        if (!problem) setText((now) => (now === text ? "" : now));
      } catch {
        setError("failed");
      }
    });
  };

  const seen = lastSeen(messages, side);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={list}
        role="log"
        aria-label={t("messages")}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-4 py-4 outline-offset-[-2px]"
      >
        {messages.length === 0 ? (
          <p className="text-muted-foreground m-auto max-w-[32ch] text-center">
            {empty}
          </p>
        ) : null}
        {messages.map((message, i) => {
          const mine = message.sender_type === side;
          const before = messages[i - 1];
          const newDay =
            !before || dayKey(before.created_at) !== dayKey(message.created_at);
          return (
            <div key={message.id} className="contents">
              {newDay ? (
                <p className="text-muted-foreground mt-2 text-center text-sm first:mt-0">
                  {formatDay(message.created_at, locale)}
                </p>
              ) : null}
              <div
                className={cn(
                  "flex max-w-[85%] flex-col gap-0.5",
                  mine ? "items-end self-end" : "items-start self-start",
                )}
              >
                <p
                  className={cn(
                    "rounded-lg px-3 py-2 text-[0.9375rem] wrap-anywhere whitespace-pre-line",
                    mine ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  <span className="sr-only">
                    {t(mine ? "you" : `from.${message.sender_type}`)}{" "}
                  </span>
                  {message.content}
                </p>
                <span className="text-muted-foreground text-xs">
                  {formatHour(message.created_at)}
                  {seen === message.id ? `, ${t("seen")}` : null}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <form
        className="flex flex-col gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {error || failed ? (
          <Notice tone="error" role="alert">
            {t(error ? `errors.${error}` : "errors.offline")}
          </Notice>
        ) : null}
        <div className="flex items-end gap-2">
          <label htmlFor={id} className="sr-only">
            {t("field")}
          </label>
          <Textarea
            id={id}
            ref={field}
            rows={1}
            maxLength={MAX_MESSAGE}
            placeholder={t("placeholder")}
            value={text}
            className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter also picks a word while typing Vietnamese.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                matchMedia("(hover: hover)").matches
              ) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button
            type="submit"
            size="icon-lg"
            loading={pending}
            aria-label={t("send")}
          >
            {pending ? null : <IconSend2 aria-hidden="true" />}
          </Button>
        </div>
      </form>
    </div>
  );
}
