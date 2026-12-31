import "server-only";
import { cache } from "react";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";
import type { UserRole } from "./roles";

export type { UserRole };

export type CurrentUser = {
  id: string;
  email: string;
  role: UserRole;
  profile: Tables<"profiles">;
};

/** Verified current user (JWT checked by getClaims) with their profile; null when signed out. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (typeof sub !== "string") return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", sub)
    .single();
  // An erased account's session lives on for up to an hour.
  if (!profile || profile.erased_at) return null;
  return { id: sub, email: profile.email, role: profile.role, profile };
});
