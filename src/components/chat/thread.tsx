"use client";

import { IconSend2 } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type ReactNode,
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
  draft = "",
  max = MAX_MESSAGE,
  waiting,
  note,
  errors,
  onSend,
  onSeen,
}: {
  side: Side;
  messages: ChatMessage[];
  /** The latest messages could not be read. */
  failed: boolean;
  empty: string;
  field?: RefObject<HTMLTextAreaElement | null>;
  /** What the field starts with. */
  draft?: string;
  max?: number;
  /** For answers that come with the sending: shown in their place meanwhile. */
  waiting?: string;
  /** Above the field. */
  note?: ReactNode;
  /** In other words than the usual ones. */
  errors?: Partial<Record<ErrorKey, string>>;
  /** Null when it was sent. */
  onSend: (content: string) => Promise<ErrorKey | null>;
  onSeen: (newest: string) => Promise<unknown>;
}) {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(draft);
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [pending, startTransition] = useTransition();

  const newest = messages.at(-1)?.id;
  useEffect(() => {
    const box = list.current;
    if (!box) return;
    // A long answer is read from its start; the browser stops at the end.
    const last = box.lastElementChild?.lastElementChild;
    box.scrollTop +=
      last && !sending
        ? last.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          64
        : box.scrollHeight;
  }, [newest, sending]);

  const unread = unseen(messages, side).at(-1)?.created_at;
  const see = useEffectEvent((until: string) => {
    onSeen(until).catch((e) => console.warn("messages not marked", e));
  });
  useEffect(() => {
    if (!unread) return;
    const mark = () => {
      if (document.visibilityState === "visible") see(unread);
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [unread]);

  const send = () => {
    const content = text.trim();
    if (!content || pending) return;
    if (waiting) {
      setSending(content);
      setText("");
      setError(null);
    }
    startTransition(async () => {
      let problem: ErrorKey | null;
      try {
        problem = await onSend(content);
      } catch {
        problem = "failed";
      }
      setError(problem);
      setSending(null);
      // What was typed meanwhile stays.
      if (waiting) {
        if (problem) setText((now) => now || content);
      } else if (!problem) setText((now) => (now === text ? "" : now));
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
        {messages.length === 0 && sending === null ? (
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
        {sending === null ? null : (
          <>
            <p className="bg-primary text-primary-foreground max-w-[85%] self-end rounded-lg px-3 py-2 text-[0.9375rem] wrap-anywhere whitespace-pre-line">
              <span className="sr-only">{t("you")} </span>
              {sending}
            </p>
            <p className="text-muted-foreground self-start text-[0.9375rem] motion-safe:animate-pulse">
              {waiting}
            </p>
          </>
        )}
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
            {error
              ? (errors?.[error] ?? t(`errors.${error}`))
              : t("errors.offline")}
          </Notice>
        ) : null}
        {note}
        <div className="flex items-end gap-2">
          <label htmlFor={id} className="sr-only">
            {t("field")}
          </label>
          <Textarea
            id={id}
            ref={field}
            rows={1}
            maxLength={max}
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
