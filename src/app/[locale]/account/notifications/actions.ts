"use server";

import { z } from "zod";
import { requireCustomer } from "@/lib/auth/customer";
import { NOTIFICATION_TYPES } from "@/lib/notifications/types";
import { allow } from "@/lib/rate-limit";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Marks what the page showed as seen: everything up to its newest entry, not
 * what came in since. The page itself is not rendered again, so its "new" marks
 * stay until the next visit.
 */
export async function markSeen(newest: string): Promise<boolean> {
  const until = z.iso.datetime({ offset: true }).safeParse(newest);
  if (!until.success) return false;
  const user = await requireCustomer("/account/notifications");
  if (!(await allow("notification", user.id))) return false;
  const db = await createServerSupabase();
  const { error } = await db
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .in("type", NOTIFICATION_TYPES)
    .is("read_at", null)
    .lte("created_at", until.data);
  if (error) console.error("markSeen failed", error);
  return !error;
}
