import createIntlMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/session";

const intl = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  // Locale negotiation first (may redirect/rewrite), then refresh the Supabase session on that response.
  return updateSession(request, intl(request));
}

export const config = {
  // Skip API routes, auth callbacks, Next internals and files with an extension.
  matcher: ["/((?!api|auth|_next|_vercel|.*\..*).*)"],
};
