"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import {
  auditOrFailed,
  dbFailure,
  staffOrNull,
} from "@/lib/admin/catalog-action";
import type { SaveState } from "@/lib/admin/catalog-form";
import { invalidateCar } from "@/lib/catalog/cache";
import { SPOT_IDS } from "@/lib/lobby/spots";
import { createServerSupabase } from "@/lib/supabase/server";

const moveInput = z.object({
  spot: z.enum(SPOT_IDS),
  carId: z.uuid().nullable(),
  was: z.uuid().nullable(),
});

/**
 * Puts a car on a place of the hall, or empties the place (`carId` null). A car
 * that has a place trades with the one standing there; a car without one takes
 * its place and sends it out of the hall. `was` is the car the caller saw there:
 * when it is another by now, nothing changes. Staff only.
 */
export async function placeInHall(input: {
  spot: string;
  carId: string | null;
  was: string | null;
}): Promise<SaveState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };
  const parsed = moveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "not_found" };
  const { spot, carId, was } = parsed.data;

  const supabase = await createServerSupabase();
  const slots = await supabase
    .from("showroom_slots")
    .select("car_id, spot")
    .or(`spot.eq.${spot}${carId ? `,car_id.eq.${carId}` : ""}`);
  if (slots.error) return dbFailure("placeInHall", slots.error);
  const there = slots.data.find((s) => s.spot === spot)?.car_id ?? null;
  if (there !== was) {
    refresh();
    return { ok: false, error: "spot_changed" };
  }
  // The car the change is about: the one coming, else the one leaving.
  const subject = carId ?? there;
  if (!subject || there === carId) return { ok: true, id: spot };
  const own = slots.data.find((s) => s.car_id === carId);

  if (carId && there && !own?.spot) {
    // A row without a place says the same as no row, and would be a second one
    // for this car.
    if (own) {
      const { error } = await supabase
        .from("showroom_slots")
        .delete()
        .eq("car_id", carId);
      if (error) return dbFailure("placeInHall", error);
    }
    const { data, error } = await supabase
      .from("showroom_slots")
      .update({ car_id: carId })
      .eq("spot", spot)
      .eq("car_id", there)
      .select("id");
    if (error) return dbFailure("placeInHall", error);
    if (!data.length) {
      refresh();
      return { ok: false, error: "spot_changed" };
    }
  } else {
    const { error } = await supabase.rpc("place_car", {
      p_car_id: subject,
      ...(carId ? { p_spot: spot } : {}),
    });
    if (error) {
      if (error.code !== "23505") return dbFailure("placeInHall", error);
      refresh();
      return { ok: false, error: "spot_changed" };
    }
  }

  // The lobby's list is one entry, so a car that moved out of the way follows.
  invalidateCar(subject);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.slot",
    entity: "showroom_slots",
    entityId: subject,
    details: { spot: carId ? spot : null, ...(there ? { was: there } : {}) },
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: spot };
}
