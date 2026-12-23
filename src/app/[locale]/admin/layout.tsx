import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SectionNav } from "@/components/section-nav";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";

// 404 rather than 403: customers should not learn that an admin area exists.
async function AdminGate({ children }: { children: React.ReactNode }) {
  const [user, t, messages] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin"),
    getMessages(),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const isAdmin = hasRole(user.role, "admin");

  const items = [
    { href: "/admin", label: t("nav.home") },
    { href: "/admin/cars", label: t("nav.cars") },
    { href: "/admin/models", label: t("nav.models") },
    { href: "/admin/brands", label: t("nav.brands") },
    ...(isAdmin ? [{ href: "/admin/users", label: t("nav.users") }] : []),
    { href: "/admin/components", label: t("nav.components") },
  ];

  return (
    <div
      data-area="admin"
      className="light bg-background text-foreground flex flex-1 flex-col"
    >
      <div className="mx-auto grid w-full max-w-[85rem] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-6 px-5 pt-2 pb-12 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10 lg:px-10 lg:pt-8">
        <div className="lg:sticky lg:top-[calc(var(--header-height)+2rem)] lg:self-start">
          <SectionNav label={t("title")} items={items} side />
        </div>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
