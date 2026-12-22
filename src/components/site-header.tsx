import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CurrencySwitcher } from "@/components/currency-switcher";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getCurrency } from "@/lib/currency";

async function UserMenu() {
  const [t, user] = await Promise.all([
    getTranslations("Header"),
    getCurrentUser(),
  ]);
  if (!user) {
    return (
      <Link href="/login" className="text-sm whitespace-nowrap underline">
        {t("login")}
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-3 text-sm whitespace-nowrap">
      {user.role !== "customer" ? (
        <Link href="/admin" className="underline">
          {t("admin")}
        </Link>
      ) : null}
      <Link href="/account/profile" className="underline">
        {t("account")}
      </Link>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost" size="sm">
          {t("logout")}
        </Button>
      </form>
    </div>
  );
}

async function CurrencyMenu() {
  return <CurrencySwitcher current={await getCurrency()} />;
}

export async function SiteHeader() {
  const t = await getTranslations("Header");
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold whitespace-nowrap">
            {t("brand")}
          </Link>
          <nav aria-label={t("brand")}>
            <Link href="/cars" className="text-sm underline">
              {t("cars")}
            </Link>
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* The switcher reads the path only when used (from the address
              bar); the boundary stays so it never blocks the shell. */}
          <Suspense
            fallback={<span className="inline-block h-8 w-24" aria-hidden />}
          >
            <LocaleSwitcher />
          </Suspense>
          <Suspense fallback={<CurrencySwitcher current="VND" disabled />}>
            <CurrencyMenu />
          </Suspense>
          <Suspense>
            <UserMenu />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
