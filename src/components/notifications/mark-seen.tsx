"use client";

import { useEffect } from "react";
import { markSeen } from "@/app/[locale]/account/notifications/actions";

/** Tells the header's bell to count again. */
export const SEEN_EVENT = "notifications-seen";

/** On the list of notifications: having it on screen is having seen them. */
export function MarkSeen({
  newest,
}: {
  /** When the newest one came in. */
  newest: string;
}) {
  useEffect(() => {
    markSeen(newest)
      .then((done) => {
        if (done) window.dispatchEvent(new Event(SEEN_EVENT));
      })
      .catch(() => {
        // Offline: they stay unread until the next visit.
      });
  }, [newest]);
  return null;
}
