import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Anonymous Supabase client: publishable key, no cookies, no session. It reads
 * nothing from the request, so it is safe inside `"use cache"` scopes and at
 * build time. RLS treats it as a guest: published catalog rows only.
 */
export function createPublicSupabase() {
  const env = publicEnv();
  return createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
