import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hasRole } from "@/lib/auth/roles";

// 404 rather than 403: customers should not learn that an admin area exists.
async function AdminGate({ children }: { children: React.ReactNode }) {
  const [user, t] = await Promise.all([
    getCurrentUser(),
    getTranslations("Admin"),
  ]);
  if (!user || !hasRole(user.role, "staff")) notFound();
  const isAdmin = hasRole(user.role, "admin");

  return (
    <div
      data-area="admin"
      className="light bg-background text-foreground flex flex-1 flex-col"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8">
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-3 text-sm whitespace-nowrap">
          <span className="font-semibold">{t("title")}</span>
          <Link href="/admin" className="underline">
            {t("nav.home")}
          </Link>
          <Link href="/admin/brands" className="underline">
            {t("nav.brands")}
          </Link>
          <Link href="/admin/models" className="underline">
            {t("nav.models")}
          </Link>
          <Link href="/admin/cars" className="underline">
            {t("nav.cars")}
          </Link>
          <Link href="/admin/components" className="underline">
            {t("nav.components")}
          </Link>
          {isAdmin ? (
            <Link href="/admin/users" className="underline">
              {t("nav.users")}
            </Link>
          ) : null}
        </nav>
        {children}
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
