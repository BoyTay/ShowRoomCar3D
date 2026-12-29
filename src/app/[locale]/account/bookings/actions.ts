"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { requireCustomer } from "@/lib/auth/customer";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";

const RESULTS = [
  "unavailable",
  "bad_time",
  "already",
  "busy",
  "too_many",
  "taken",
] as const;
export type BookingError =
  (typeof RESULTS)[number] | "bad_phone" | "too_fast" | "failed";
export type BookingState = { error: BookingError } | null;

const input = z.object({
  carId: z.uuid(),
  start: z.iso.datetime(),
  note: z.string().trim().max(1000),
});
const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** Asks for a visit; staff have to confirm it. */
export async function bookTestDrive(
  _prev: BookingState,
  formData: FormData,
): Promise<BookingState> {
  const user = await requireCustomer(field(formData, "next"));
  const parsed = input.safeParse({
    carId: field(formData, "carId"),
    start: field(formData, "start"),
    note: field(formData, "note"),
  });
  if (!parsed.success) return { error: "bad_time" };
  const phone = field(formData, "phone").replace(/[\s.()-]/g, "");
  if (!/^\+?[0-9]{9,15}$/.test(phone)) return { error: "bad_phone" };
  if (!(await allow("booking", user.id))) return { error: "too_fast" };

  const { data, error } = await createAdminSupabase()
    .rpc("book_test_drive", {
      p_user: user.id,
      p_car: parsed.data.carId,
      p_start: parsed.data.start,
      p_phone: phone,
      p_note: parsed.data.note,
    })
    .single();
  if (error) {
    console.error("bookTestDrive failed", error);
    return { error: "failed" };
  }
  if (data.result !== "booked") {
    // The hours on the page were out of date.
    refresh();
    return { error: RESULTS.find((r) => r === data.result) ?? "failed" };
  }
  return redirect({
    href: { pathname: "/account/bookings", query: { booked: "1" } },
    locale: await getLocale(),
  });
}

export type CancelBookingState = {
  error: "closed" | "too_fast" | "failed";
} | null;

export async function cancelBooking(
  _prev: CancelBookingState,
  formData: FormData,
): Promise<CancelBookingState> {
  const user = await requireCustomer("/account/bookings");
  const id = z.uuid().safeParse(field(formData, "bookingId"));
  if (!id.success) return { error: "closed" };
  if (!(await allow("bookingCancel", user.id))) return { error: "too_fast" };
  const { data, error } = await createAdminSupabase().rpc("cancel_test_drive", {
    p_booking: id.data,
    p_user: user.id,
  });
  if (error) {
    console.error("cancelBooking failed", error);
    return { error: "failed" };
  }
  refresh();
  return data ? null : { error: "closed" };
}
