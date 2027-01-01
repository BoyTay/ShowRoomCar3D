"use client";

import { IconMessageCircle, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { markChatSeen, sendMessage } from "@/app/[locale]/chat-actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { unseen } from "@/lib/chat/messages";
import { Thread } from "./thread";
import { useLiveMessages } from "./use-live-messages";

/** The button in the corner and the conversation it opens. */
export function ChatWidget({
  signedIn,
  chat,
}: {
  signedIn: boolean;
  chat: { id: string; unread: number } | null;
}) {
  const t = useTranslations("Chat");
  const [open, setOpen] = useState(false);
  // The connection starts with the first opening and then stays, so that an
  // answer shows on the closed button too.
  const [used, setUsed] = useState(false);
  const [started, setStarted] = useState<string | null>(null);
  const conversation = chat?.id ?? started;
  const { messages, failed, reload } = useLiveMessages(conversation, used);
  const unread = messages
    ? unseen(messages, "customer").length
    : (chat?.unread ?? 0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const loading = conversation !== null && !messages && !failed;
  useEffect(() => {
    if (open) (field.current ?? panel.current)?.focus();
  }, [open, loading]);

  const close = () => {
    setOpen(false);
    // The button is back once this has rendered.
    requestAnimationFrame(() => button.current?.focus());
  };
  const path = () => location.pathname + location.search;

  return (
    <div data-chat="" className="text-foreground">
      {open ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={t("title")}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
          className="bg-card motion-safe:animate-drop fixed inset-x-2 bottom-2 z-40 flex h-[min(34rem,calc(100dvh-var(--header-height)-1rem))] flex-col overflow-hidden rounded-lg border shadow-2xl outline-none sm:right-5 sm:bottom-5 sm:left-auto sm:w-96"
        >
          <div className="flex items-center gap-3 border-b py-2 pr-2 pl-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.0625rem]">{t("title")}</h2>
              <p className="text-muted-foreground text-sm">{t("hours")}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("close")}
              onClick={close}
            >
              <IconX aria-hidden="true" />
            </Button>
          </div>
          {signedIn ? (
            loading ? (
              <p className="text-muted-foreground m-auto">{t("loading")}</p>
            ) : (
              <Thread
                side="customer"
                messages={messages ?? []}
                failed={failed}
                empty={t("empty")}
                field={field}
                onSend={async (content) => {
                  const result = await sendMessage(content, path());
                  if (!result.ok) return result.error;
                  // In this order, or "loading" would take the field away.
                  await reload(result.conversation);
                  setStarted(result.conversation);
                  return null;
                }}
                onSeen={markChatSeen}
              />
            )
          ) : (
            <div className="m-auto flex max-w-[34ch] flex-col items-center gap-4 p-5 text-center">
              <p>{t("guest")}</p>
              <Link
                href={{ pathname: "/login", query: { next: path() } }}
                className={buttonVariants({ className: "w-full" })}
                onClick={() => setOpen(false)}
              >
                {t("signIn")}
              </Link>
              <Link
                href="/contact"
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full",
                })}
                onClick={() => setOpen(false)}
              >
                {t("contact")}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="fixed right-4 bottom-[calc(1rem+var(--foot,0rem)+env(safe-area-inset-bottom))] z-30 sm:right-5">
          <Button
            ref={button}
            type="button"
            size="icon-lg"
            aria-haspopup="dialog"
            aria-label={t("open", { count: unread })}
            className="size-12 rounded-full shadow-lg"
            onClick={() => {
              setUsed(true);
              setOpen(true);
            }}
          >
            <IconMessageCircle aria-hidden="true" className="size-6" />
          </Button>
          {unread > 0 ? (
            <span
              aria-hidden="true"
              className="bg-selected text-selected-foreground pointer-events-none absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs leading-none font-semibold tabular-nums"
            >
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </div>
      )}
      <span aria-live="polite" className="sr-only">
        {!open && messages && unread > 0 ? t("open", { count: unread }) : null}
      </span>
    </div>
  );
}
