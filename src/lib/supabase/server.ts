import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/** Supabase client for Server Components, Server Actions and Route Handlers. */
export async function createServerSupabase() {
  const env = publicEnv();
  const cookieStore = await cookies();
  // The client compares the session with the clock as soon as it exists.
  await io();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component: cookies are read-only there.
            // The proxy refreshes the session and writes cookies instead.
          }
        },
      },
    },
  );
}
