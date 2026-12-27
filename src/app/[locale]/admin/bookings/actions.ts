"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { staffOrNull } from "@/lib/admin/catalog-action";
import { createAdminSupabase } from "@/lib/supabase/admin";

const DECISIONS = ["confirmed", "rejected", "completed"] as const;
export type Decision = (typeof DECISIONS)[number];
/** `done` is the message to show: AdminBookings.done. */
export type BookingResult =
  | { ok: true; done: Decision | "moved" }
  | {
      ok: false;
      error:
        "forbidden" | "invalid" | "closed" | "taken" | "bad_time" | "failed";
    };

const decideInput = z
  .object({
    id: z.uuid(),
    to: z.enum(DECISIONS),
    reason: z.string().trim().max(500).optional(),
  })
  .refine(({ to, reason }) => to !== "rejected" || reason);

/** Confirms, refuses with a reason, or notes that the visit took place. */
export async function decideBooking(input: {
  id: string;
  to: Decision;
  reason?: string;
}): Promise<BookingResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  const parsed = decideInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { id, to, reason } = parsed.data;
  const { data, error } = await createAdminSupabase().rpc("decide_test_drive", {
    p_booking: id,
    p_actor: user.id,
    p_to: to,
    p_note: reason,
  });
  if (error) {
    console.error("decideBooking failed", error);
    return { ok: false, error: "failed" };
  }
  refresh();
  return data ? { ok: true, done: to } : { ok: false, error: "closed" };
}

const moveInput = z.object({ id: z.uuid(), start: z.iso.datetime() });

/** Another hour, which staff agreed with the customer. */
export async function moveBooking(input: {
  id: string;
  start: string;
}): Promise<BookingResult> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  const parsed = moveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { data, error } = await createAdminSupabase().rpc("move_test_drive", {
    p_booking: parsed.data.id,
    p_actor: user.id,
    p_start: parsed.data.start,
  });
  if (error) {
    console.error("moveBooking failed", error);
    return { ok: false, error: "failed" };
  }
  refresh();
  if (data === "moved") return { ok: true, done: "moved" };
  return {
    ok: false,
    error: data === "taken" || data === "bad_time" ? data : "closed",
  };
}
