import { IconSearch } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CurrencySwitcher } from "@/components/currency-switcher";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { SiteMenu } from "@/components/site-menu";
import { SiteLinks, SiteNav } from "@/components/site-nav";
import { Button, buttonVariants } from "@/components/ui/button";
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
      <Link href="/login" className={buttonVariants({ variant: "outline" })}>
        {t("login")}
      </Link>
    );
  }
  const quiet = buttonVariants({ variant: "ghost" });
  return (
    <div className="flex flex-wrap items-center gap-1 max-lg:-ml-4">
      {user.role !== "customer" ? (
        <Link href="/admin" className={quiet}>
          {t("admin")}
        </Link>
      ) : null}
      <Link href="/account/profile" className={quiet}>
        {t("account")}
      </Link>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="ghost">
          {t("logout")}
        </Button>
      </form>
    </div>
  );
}

async function CurrencyMenu() {
  return <CurrencySwitcher current={await getCurrency()} />;
}

/** Language and currency. */
function Settings() {
  return (
    <>
      {/* The switcher reads the path only when used (from the address
          bar); the boundary stays so it never blocks the shell. */}
      <Suspense
        fallback={<span className="inline-block h-10 w-28" aria-hidden />}
      >
        <LocaleSwitcher />
      </Suspense>
      <Suspense fallback={<CurrencySwitcher current="VND" disabled />}>
        <CurrencyMenu />
      </Suspense>
    </>
  );
}

/**
 * One line, as tall as `--header-height`. Phones and tablets get the car list
 * and a menu; from 1024 px everything is in the line, staff links included.
 */
export async function SiteHeader() {
  const t = await getTranslations("Header");
  return (
    <header className="bg-background sticky top-0 z-40 h-(--header-height) border-b">
      <div className="mx-auto flex h-full w-full max-w-[85rem] items-center gap-2 px-5 lg:px-10">
        <Link
          href="/"
          // The menu's link to the hall prefetches it, where that is wanted.
          prefetch={false}
          className="font-heading mr-auto flex h-11 items-center text-[1.0625rem] font-semibold whitespace-nowrap lg:mr-5"
        >
          {t("brand")}
        </Link>
        <div className="mr-auto hidden lg:block">
          <Suspense fallback={<SiteLinks place="bar" />}>
            <SiteNav place="bar" />
          </Suspense>
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <Settings />
          <Suspense>
            <UserMenu />
          </Suspense>
        </div>
        <div className="flex items-center lg:hidden">
          <Link
            href="/cars"
            aria-label={t("find")}
            className={buttonVariants({ variant: "ghost", size: "icon-lg" })}
          >
            <IconSearch aria-hidden="true" />
          </Link>
          <SiteMenu
            settings={<Settings />}
            account={
              <Suspense>
                <UserMenu />
              </Suspense>
            }
          />
        </div>
      </div>
    </header>
  );
}
