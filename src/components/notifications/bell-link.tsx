"use client";

import { IconBell } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { startTransition, useEffect, useEffectEvent, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { NOTIFICATION_TYPES } from "@/lib/notifications/types";
import { SEEN_EVENT } from "./mark-seen";

type Unread = { count: number };

/**
 * The way to the notifications, with how many are new. The number follows the
 * database while the page is open. Where that connection fails, it is counted
 * again when the visitor comes back to the tab.
 */
export function BellLink({
  userId,
  unread,
}: {
  userId: string;
  unread: Unread;
}) {
  const t = useTranslations("Notifications");
  const router = useRouter();
  const path = usePathname();
  // Counted in the browser since the server sent `since`; a newer answer from
  // the server is a new object, and wins.
  const [live, setLive] = useState<Unread & { since: Unread }>();
  const count = live?.since === unread ? live.count : unread.count;

  const show = useEffectEvent((next: number) =>
    setLive({ count: next, since: unread }),
  );
  // Orders, visits and the list itself then show what the notification is about.
  const onNew = useEffectEvent(() => {
    if (path.startsWith("/account")) startTransition(() => router.refresh());
  });

  useEffect(() => {
    let stop = () => {};
    let stopped = false;

    const start = async () => {
      // Not part of the page's own code: most visitors are not signed in.
      const { createBrowserSupabase } = await import("@/lib/supabase/client");
      if (stopped) return;
      const db = createBrowserSupabase();
      const recount = async () => {
        const { count, error } = await db
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .in("type", NOTIFICATION_TYPES)
          .is("read_at", null);
        if (!stopped && !error && count !== null) show(count);
      };
      const onVisible = () => {
        if (document.visibilityState === "visible") void recount();
      };
      const onSeen = () => void recount();
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener(SEEN_EVENT, onSeen);

      const mine = {
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      };
      const channel = db
        .channel(`notifications:${userId}`)
        .on("postgres_changes", { event: "INSERT", ...mine }, () => {
          void recount();
          onNew();
        })
        // Seen in another tab or on another device.
        .on("postgres_changes", { event: "UPDATE", ...mine }, onSeen);
      stop = () => {
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener(SEEN_EVENT, onSeen);
        void db.removeChannel(channel);
      };

      // The database sends a row only to its owner: say who this is first.
      await db.realtime.setAuth();
      if (!stopped) channel.subscribe();
    };

    start().catch((error) => console.warn("notifications not live", error));
    return () => {
      stopped = true;
      stop();
    };
  }, [userId]);

  return (
    <>
      <Link
        href="/account/notifications"
        prefetch={false}
        aria-label={t("bell", { count })}
        className={buttonVariants({
          variant: "ghost",
          size: "icon",
          className: "relative",
        })}
      >
        <IconBell aria-hidden="true" />
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="bg-selected text-selected-foreground absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full px-1 text-[0.6875rem] leading-none font-semibold tabular-nums lg:top-0.5"
          >
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </Link>
      <span aria-live="polite" className="sr-only">
        {live && count > 0 ? t("bell", { count }) : null}
      </span>
    </>
  );
}
