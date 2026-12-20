import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/account-nav";
import { redirect } from "@/i18n/navigation";
import { needsConsent } from "@/lib/auth/consent";
import { getCurrentUser } from "@/lib/auth/current-user";

// The proxy already sends signed-out visitors to /login; this re-checks with the verified
// user and sends anyone without current consent to /consent first.
async function AccountGate({ children }: { children: React.ReactNode }) {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) return redirect({ href: "/login", locale });
  if (needsConsent(user.profile)) return redirect({ href: "/consent", locale });
  return (
    <>
      <div className="mx-auto w-full max-w-5xl px-6 pt-6">
        <AccountNav />
      </div>
      {children}
    </>
  );
}

export default function AccountLayout({
  children,
}: LayoutProps<"/[locale]/account">) {
  return (
    <Suspense>
      <AccountGate>{children}</AccountGate>
    </Suspense>
  );
}
