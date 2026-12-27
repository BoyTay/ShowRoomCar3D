import "server-only";
import { getLocale } from "next-intl/server";
import { getPathname, redirect } from "@/i18n/navigation";
import { needsConsent } from "./consent";
import { getCurrentUser, type CurrentUser } from "./current-user";
import { safeNextPath } from "./safe-next";

/** For a customer's action: who is signed in, or off to sign in and back to `next`. */
export async function requireCustomer(next: string): Promise<CurrentUser> {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) {
    const back = safeNextPath(next, getPathname({ href: "/cars", locale }));
    return redirect({
      href: { pathname: "/login", query: { next: back } },
      locale,
    });
  }
  if (needsConsent(user.profile)) return redirect({ href: "/consent", locale });
  return user;
}
