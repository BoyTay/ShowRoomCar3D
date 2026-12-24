import {
  IconHeart,
  IconLayoutDashboard,
  IconLogout,
  IconReceipt,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CurrencySwitcher } from "@/components/currency-switcher";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MotionSwitch } from "@/components/motion-switch";
import { SettingsPopover } from "@/components/settings-popover";
import { SoundSwitch } from "@/components/sound-switch";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getCurrency } from "@/lib/currency";
import { initials } from "@/lib/initials";

/**
 * One id for each language: after a change of language Next keeps the previous
 * page, hidden, and the button must not open the panel over there.
 */
const settingsId = async () => `settings-${await getLocale()}`;

const ROW =
  "hover:bg-muted flex min-h-11 items-center gap-3 rounded-sm px-2 text-[0.9375rem] font-medium transition-colors [&_svg]:size-5";

/** The button's look for everyone, until the session is known. */
export async function SettingsButton({
  name,
}: {
  /** Whose initials to show in place of the gear. */
  name?: string;
}) {
  const t = await getTranslations("Settings");
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      popoverTarget={await settingsId()}
      aria-label={
        name ? t("openAccount", { initials: initials(name) }) : t("title")
      }
    >
      {name ? (
        <span
          aria-hidden="true"
          className="border-input bg-muted grid size-8 place-items-center rounded-full border text-xs"
        >
          {initials(name)}
        </span>
      ) : (
        <IconSettings aria-hidden="true" />
      )}
    </Button>
  );
}

/** Reads the session: render in <Suspense>, with the plain button meanwhile. */
export async function UserButton() {
  const user = await getCurrentUser();
  return (
    <SettingsButton
      name={user ? user.profile.full_name || user.email : undefined}
    />
  );
}

export async function LoginLink({ place }: { place: "bar" | "menu" }) {
  const [t, user] = await Promise.all([
    getTranslations("Header"),
    getCurrentUser(),
  ]);
  if (user) return null;
  return (
    <Link
      href="/login"
      className={
        place === "bar"
          ? buttonVariants({ variant: "outline" })
          : buttonVariants({ size: "lg", className: "mt-4 w-full" })
      }
    >
      {t("login")}
    </Link>
  );
}

async function AccountLinks() {
  const [t, user] = await Promise.all([
    getTranslations("Header"),
    getCurrentUser(),
  ]);
  if (!user) return null;
  return (
    <div className="mb-4 border-b pb-3">
      <p className="truncate font-semibold">
        {user.profile.full_name || user.email}
      </p>
      <nav aria-label={t("account")} className="-mx-2 mt-2 grid">
        {user.role !== "customer" ? (
          <Link href="/admin" className={ROW}>
            <IconLayoutDashboard aria-hidden="true" />
            {t("admin")}
          </Link>
        ) : null}
        <Link href="/account/profile" className={ROW}>
          <IconUser aria-hidden="true" />
          {t("account")}
        </Link>
        <Link href="/account/favorites" className={ROW}>
          <IconHeart aria-hidden="true" />
          {t("favorites")}
        </Link>
        <Link href="/account/orders" className={ROW}>
          <IconReceipt aria-hidden="true" />
          {t("orders")}
        </Link>
      </nav>
    </div>
  );
}

async function SignOut() {
  const [t, user] = await Promise.all([
    getTranslations("Header"),
    getCurrentUser(),
  ]);
  if (!user) return null;
  return (
    <form action="/auth/signout" method="post" className="-mx-2 mt-3">
      <button type="submit" className={`${ROW} w-full cursor-pointer`}>
        <IconLogout aria-hidden="true" />
        {t("logout")}
      </button>
    </form>
  );
}

async function CurrencyMenu() {
  return <CurrencySwitcher current={await getCurrency()} />;
}

/**
 * The panel of the header's button. The layout puts it after the footer, in a
 * Suspense boundary of its own: as part of the page's frame it would take its
 * share of the 12.8 KB that React shows at once (see globals.css) from the
 * car's photo. Browsers move the focus from the button into it all the same.
 */
export async function SettingsPanel() {
  const t = await getTranslations("Settings");
  return (
    <SettingsPopover id={await settingsId()} label={t("title")}>
      <Settings />
    </SettingsPopover>
  );
}

/** The account's links, then language, currency and motion: in the header's panel and in the phone menu. */
export async function Settings() {
  const t = await getTranslations("Settings");
  return (
    <>
      <Suspense>
        <AccountLinks />
      </Suspense>
      <h2 className="text-[1.0625rem]">{t("title")}</h2>
      <div className="mt-3.5 grid gap-4">
        {/* It reads the path only when used (from the address bar); the
            boundary stays so it never blocks the shell. */}
        <Suspense fallback={<div className="h-18" />}>
          <LocaleSwitcher />
        </Suspense>
        <Suspense fallback={<CurrencySwitcher current="VND" disabled />}>
          <CurrencyMenu />
        </Suspense>
        <MotionSwitch />
        <SoundSwitch />
      </div>
      <Suspense>
        <SignOut />
      </Suspense>
    </>
  );
}
