import { IconSearch } from "@tabler/icons-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { HpMark } from "@/components/hp-mark";
import { Bell } from "@/components/notifications/bell";
import {
  LoginLink,
  Settings,
  SettingsButton,
  UserButton,
} from "@/components/settings";
import { SiteMenu } from "@/components/site-menu";
import { SiteLinks, SiteNav } from "@/components/site-nav";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * One line, as tall as `--header-height`: the name, the main links and one
 * button for the account and the settings. Phones and tablets get the car list
 * and a menu that holds the same things.
 */
export async function SiteHeader() {
  const t = await getTranslations("Header");
  return (
    <header className="bg-background sticky top-0 z-40 h-(--header-height) border-b [view-transition-name:head]">
      <div className="mx-auto flex h-full w-full max-w-[85rem] items-center gap-2 px-5 lg:px-10">
        <Link
          href="/"
          // The menu's link to the hall prefetches it, where that is wanted.
          prefetch={false}
          className="font-heading mr-auto flex h-11 items-center gap-2.5 text-[1.0625rem] font-semibold whitespace-nowrap lg:mr-5"
        >
          <HpMark className="h-6 shrink-0" />
          {t("brand")}
        </Link>
        <div className="mr-auto hidden lg:block">
          <Suspense fallback={<SiteLinks place="bar" />}>
            <SiteNav place="bar" />
          </Suspense>
        </div>
        <Suspense>
          <Bell />
        </Suspense>
        <div className="hidden items-center gap-2 lg:flex">
          <Suspense>
            <LoginLink place="bar" />
          </Suspense>
          <Suspense fallback={<SettingsButton />}>
            <UserButton />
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
          <SiteMenu>
            <Settings />
            <Suspense>
              <LoginLink place="menu" />
            </Suspense>
          </SiteMenu>
        </div>
      </div>
    </header>
  );
}
