import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import { NOTIFICATION_TYPES, notificationSubject } from "./types";

const CAR =
  "car:cars(year, model:car_models(name, brand:brands(name)))" as const;

/** How many the signed-in user has not seen (RLS: only their own). */
export async function countUnread(userId: string): Promise<number> {
  const db = await createServerSupabase();
  const { count, error } = await db
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("type", NOTIFICATION_TYPES)
    .is("read_at", null);
  if (error) {
    // The bell is on every page: without its number the page still works.
    console.error("unread notifications not counted", error);
    return 0;
  }
  return count ?? 0;
}

/** The latest ones, each with the order or visit it is about. */
export async function listMyNotifications(userId: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("notifications")
    .select("id, type, payload, read_at, created_at")
    .eq("user_id", userId)
    .in("type", NOTIFICATION_TYPES)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("notifications read failed", { cause: error });

  const rows = data.flatMap(({ type, payload, ...row }) => {
    const subject = notificationSubject(type, payload);
    return subject ? [{ ...row, subject }] : [];
  });
  const ids = (kind: "order" | "booking") => [
    ...new Set(
      rows.flatMap(({ subject }) =>
        subject.kind === kind ? [subject.id] : [],
      ),
    ),
  ];
  const [orders, bookings] = await Promise.all([
    db
      .from("orders")
      .select(`id, ${CAR}`)
      .eq("user_id", userId)
      .in("id", ids("order")),
    db
      .from("test_drive_bookings")
      .select(`id, scheduled_at, ends_at, ${CAR}`)
      .eq("user_id", userId)
      .in("id", ids("booking")),
  ]);
  if (orders.error)
    throw new Error("notified orders read failed", { cause: orders.error });
  if (bookings.error)
    throw new Error("notified visits read failed", { cause: bookings.error });

  return rows.map(({ subject, ...row }) => ({
    ...row,
    type: subject.type,
    href:
      subject.kind === "order"
        ? `/account/orders/${subject.id}`
        : "/account/bookings",
    order: orders.data.find((o) => o.id === subject.id),
    booking: bookings.data.find((b) => b.id === subject.id),
  }));
}
