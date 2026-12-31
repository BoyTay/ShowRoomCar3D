"use server";

import { refresh } from "next/cache";
import { requireCustomer } from "@/lib/auth/customer";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";

/** What may stand in the way: see erasure_blocker() in the database. */
const BLOCKERS = ["staff", "order", "refund"] as const;
export type ErasureState = {
  error: (typeof BLOCKERS)[number] | "too_fast" | "failed";
} | null;

/** Asks the showroom to erase the account. An admin carries it out. */
export async function requestErasure(): Promise<ErasureState> {
  const user = await requireCustomer("/account/profile");
  if (!(await allow("erasure", user.id))) return { error: "too_fast" };
  const { data, error } = await createAdminSupabase().rpc("request_erasure", {
    p_user: user.id,
  });
  const blocker = BLOCKERS.find((known) => known === data);
  if (blocker) return { error: blocker };
  if (error || data !== "requested") {
    console.error("requestErasure failed", error ?? data);
    return { error: "failed" };
  }
  refresh();
  return null;
}

export async function withdrawErasure(): Promise<ErasureState> {
  const user = await requireCustomer("/account/profile");
  if (!(await allow("erasure", user.id))) return { error: "too_fast" };
  const { error } = await createAdminSupabase().rpc("withdraw_erasure", {
    p_user: user.id,
  });
  if (error) {
    console.error("withdrawErasure failed", error);
    return { error: "failed" };
  }
  refresh();
  return null;
}
