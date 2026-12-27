import type { Database } from "@/types/database";

export type BookingStatus = Database["public"]["Enums"]["booking_status"];

/** The same rules as private.is_test_drive_slot, which has the last word. */
export const FIRST_HOUR = 8;
export const LAST_HOUR = 16;
export const DAYS_AHEAD = 14;
export const NOTICE_HOURS = 2;

const HOUR = 3_600_000;
/** Vietnam keeps UTC+7 all year. */
const OFFSET = 7 * HOUR;

export type SlotDay = {
  /** "2026-12-28", in Vietnam. */
  date: string;
  /** Starts, as ISO times in UTC. */
  slots: string[];
};

/** Every visit that can still be asked for, by day. Days without one are left out. */
export function slotDays(now: Date): SlotDay[] {
  const today = new Date(now.getTime() + OFFSET).toISOString().slice(0, 10);
  const midnight = Date.parse(`${today}T00:00:00+07:00`);
  const earliest = now.getTime() + NOTICE_HOURS * HOUR;
  const days: SlotDay[] = [];
  for (let n = 0; n <= DAYS_AHEAD; n++) {
    const start = midnight + n * 24 * HOUR;
    const local = new Date(start + OFFSET);
    if (local.getUTCDay() === 0) continue;
    const slots: string[] = [];
    for (let h = FIRST_HOUR; h <= LAST_HOUR; h++)
      if (start + h * HOUR >= earliest)
        slots.push(new Date(start + h * HOUR).toISOString());
    if (slots.length > 0)
      days.push({ date: local.toISOString().slice(0, 10), slots });
  }
  return days;
}

/** A visit nobody answered in time is over like the others. */
export function shownBooking(
  booking: { status: BookingStatus; ends_at: string },
  now: Date,
): BookingStatus | "lapsed" {
  return booking.status === "pending" && new Date(booking.ends_at) <= now
    ? "lapsed"
    : booking.status;
}

/** Still ahead and not called off: the customer can cancel it, staff can move it. */
export const isAhead = (
  booking: { status: BookingStatus; scheduled_at: string },
  now: Date,
) =>
  (booking.status === "pending" || booking.status === "confirmed") &&
  new Date(booking.scheduled_at) > now;

/** On a car page, opens the booking dialog: where signing in leads back to. */
export const TEST_DRIVE_ANCHOR = "test-drive";
