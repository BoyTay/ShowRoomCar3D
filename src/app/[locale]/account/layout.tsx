import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { SectionNav } from "@/components/section-nav";
import { redirect } from "@/i18n/navigation";
import { needsConsent } from "@/lib/auth/consent";
import { getCurrentUser } from "@/lib/auth/current-user";

// The proxy already sends signed-out visitors to /login; this re-checks with the verified
// user and sends anyone without current consent to /consent first.
async function AccountGate({ children }: { children: React.ReactNode }) {
  const [user, locale, t] = await Promise.all([
    getCurrentUser(),
    getLocale(),
    getTranslations("Account.nav"),
  ]);
  if (!user) return redirect({ href: "/login", locale });
  if (needsConsent(user.profile)) return redirect({ href: "/consent", locale });
  return (
    <>
      <div className="mx-auto w-full max-w-[85rem] px-5 pt-2 lg:px-10 lg:pt-4">
        <SectionNav
          label={t("label")}
          items={[
            { href: "/account/profile", label: t("profile") },
            { href: "/account/favorites", label: t("favorites") },
            { href: "/account/configs", label: t("configs") },
            { href: "/account/orders", label: t("orders") },
            { href: "/account/bookings", label: t("bookings") },
            { href: "/account/notifications", label: t("notifications") },
          ]}
        />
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
