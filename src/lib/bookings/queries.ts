import "server-only";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

const CAR =
  "car:cars(id, slug, year, status, thumbnail_url, model:car_models(name, brand:brands(name)))" as const;

/**
 * The hours already given away on these cars, by car. Secret client: customers
 * may not read the bookings of others, and only the hours leave this function.
 */
export async function takenSlots(
  carIds: string[],
): Promise<Map<string, string[]>> {
  const taken = new Map<string, string[]>();
  if (carIds.length === 0) return taken;
  const { data, error } = await createAdminSupabase()
    .from("test_drive_bookings")
    .select("car_id, scheduled_at")
    .in("car_id", carIds)
    .in("status", ["pending", "confirmed"])
    .gt("ends_at", new Date().toISOString());
  if (error) throw new Error("taken slots read failed", { cause: error });
  for (const { car_id, scheduled_at } of data)
    taken.set(car_id, [
      ...(taken.get(car_id) ?? []),
      new Date(scheduled_at).toISOString(),
    ]);
  return taken;
}

/** The customer's visits, latest first. Staff may read all of them, hence the filter. */
export async function listMyBookings(userId: string) {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("test_drive_bookings")
    .select(`id, status, scheduled_at, ends_at, staff_note, ${CAR}`)
    .eq("user_id", userId)
    .order("scheduled_at", { ascending: false })
    .limit(50);
  if (error) throw new Error("bookings read failed", { cause: error });
  return data;
}

/** Whether the customer already has a visit ahead on this car. */
export async function hasBooking(
  userId: string,
  carId: string,
): Promise<boolean> {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("test_drive_bookings")
    .select("id")
    .eq("user_id", userId)
    .eq("car_id", carId)
    .in("status", ["pending", "confirmed"])
    .gt("ends_at", new Date().toISOString())
    .limit(1);
  if (error) throw new Error("booking read failed", { cause: error });
  return data.length > 0;
}

export const BOOKING_TABS = ["upcoming", "pending", "past"] as const;
export type BookingTab = (typeof BOOKING_TABS)[number];
export const BOOKINGS_PAGE = 20;

/** One page of a tab with its size. Session client: staff read every booking (RLS). */
export async function listBookings(tab: BookingTab, page: number) {
  const db = await createServerSupabase();
  const now = new Date().toISOString();
  const from = (page - 1) * BOOKINGS_PAGE;
  const query = db.from("test_drive_bookings").select(
    `id, status, scheduled_at, ends_at, phone, customer_note, staff_note,
      ${CAR}, customer:profiles(full_name, email)` as const,
  );
  const filtered =
    tab === "past"
      ? query.or(`ends_at.lte.${now},status.in.(rejected,cancelled,completed)`)
      : query
          .in(
            "status",
            tab === "pending" ? ["pending"] : ["pending", "confirmed"],
          )
          .gt("ends_at", now);
  const { data, error } = await filtered
    .order("scheduled_at", { ascending: tab !== "past" })
    .order("id")
    .range(from, from + BOOKINGS_PAGE - 1);
  if (error) throw new Error("bookings read failed", { cause: error });
  return data;
}

export async function countBookings(): Promise<Record<BookingTab, number>> {
  const db = await createServerSupabase();
  const now = new Date().toISOString();
  const head = () =>
    db.from("test_drive_bookings").select("id", { count: "exact", head: true });
  const [all, upcoming, pending] = await Promise.all([
    head(),
    head().in("status", ["pending", "confirmed"]).gt("ends_at", now),
    head().eq("status", "pending").gt("ends_at", now),
  ]);
  const error = all.error ?? upcoming.error ?? pending.error;
  if (error) throw new Error("bookings count failed", { cause: error });
  return {
    upcoming: upcoming.count ?? 0,
    pending: pending.count ?? 0,
    past: (all.count ?? 0) - (upcoming.count ?? 0),
  };
}
