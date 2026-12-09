import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { carrySession, updateSession } from "@/lib/supabase/session";

const intl = createIntlMiddleware(routing);

// Pages that need a signed-in user, with or without the /en prefix.
const PROTECTED = /^\/(?:en\/)?(?:account|admin|consent|reset\/update)(?:\/|$)/;

export async function proxy(request: NextRequest) {
  // Locale negotiation first (may redirect/rewrite), then refresh the Supabase session on that response.
  const { response, userId } = await updateSession(request, intl(request));

  const { pathname, search } = request.nextUrl;
  if (!userId && PROTECTED.test(pathname)) {
    const isEnglish = pathname === "/en" || pathname.startsWith("/en/");
    const login = new URL(isEnglish ? "/en/login" : "/login", request.url);
    login.searchParams.set("next", pathname + search);
    return carrySession(response, NextResponse.redirect(login));
  }
  return response;
}

export const config = {
  // Skip API routes, auth callbacks, Next internals and files with an extension.
  matcher: ["/((?!api|auth|_next|_vercel|.*\\..*).*)"],
};
