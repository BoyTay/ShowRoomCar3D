import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

/**
 * Customers who asked for their account to be erased, longest waiting first.
 * Session client: staff read every profile (RLS). A failed read shows none, so
 * that the pages around it still work.
 */
export async function listErasureRequests() {
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("profiles")
    .select("id, email, full_name, deletion_requested_at")
    .not("deletion_requested_at", "is", null)
    .order("deletion_requested_at")
    .limit(100);
  if (error) {
    console.error("erasure requests read failed", error);
    return [];
  }
  return data;
}
