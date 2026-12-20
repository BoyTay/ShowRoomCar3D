import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { CarCard } from "@/lib/catalog/queries";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

type Db = SupabaseClient<Database>;

/** Newest favourites shown on /account/favorites; keeps the `in (…)` URL short. */
const MAX_FAVORITES = 100;

/** Verified user id from the JWT (no profile lookup), or null when signed out. */
async function claimedUserId(db: Db): Promise<string | null> {
  const { data } = await db.auth.getClaims();
  const sub = data?.claims?.sub;
  return typeof sub === "string" ? sub : null;
}

/**
 * Car ids the signed-in user has favourited; empty when signed out. One query
 * per request: pages ask once and pass `favorited` down to each card. A query
 * error is logged and yields an empty set. Staff may
 * read every row of `favorites` under RLS, so the user filter is explicit.
 */
export const getFavoriteIds = cache(async (): Promise<Set<string>> => {
  const db = await createServerSupabase();
  const userId = await claimedUserId(db);
  if (!userId) return new Set();
  const { data, error } = await db
    .from("favorites")
    .select("car_id")
    .eq("user_id", userId);
  if (error) {
    // The hearts are a nicety: a failed lookup must not take the page down.
    console.error("getFavoriteIds failed", error);
    return new Set();
  }
  return new Set((data ?? []).map((row) => row.car_id));
});

/**
 * The user's favourite cars, most recently added first. `car_cards` is a view,
 * so this is two queries instead of an embed. Only published cars are returned,
 * even for staff accounts whose RLS would let them read drafts.
 */
export async function listFavoriteCars(
  db: Db,
  userId: string,
): Promise<CarCard[]> {
  const { data: rows, error } = await db
    .from("favorites")
    .select("car_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(MAX_FAVORITES);
  if (error) throw error;
  const ids = (rows ?? []).map((row) => row.car_id);
  if (ids.length === 0) return [];

  const { data: cars, error: carsError } = await db
    .from("car_cards")
    .select("*")
    .in("id", ids)
    .eq("is_published", true);
  if (carsError) throw carsError;

  const byId = new Map((cars ?? []).map((car) => [car.id, car]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
