import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

const CACHE_HEADERS = ["cache-control", "expires", "pragma"] as const;

/**
 * Refreshes the Supabase session for this request and copies any refreshed
 * auth cookies (and no-cache headers) onto `response`, which is returned.
 */
export async function updateSession(
  request: NextRequest,
  response: NextResponse,
): Promise<NextResponse> {
  const env = publicEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet)
            request.cookies.set(name, value);
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers ?? {})) {
            if (
              CACHE_HEADERS.includes(
                key.toLowerCase() as (typeof CACHE_HEADERS)[number],
              )
            ) {
              response.headers.set(key, value);
            }
          }
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims(): it refreshes the token.
  await supabase.auth.getClaims();
  return response;
}
