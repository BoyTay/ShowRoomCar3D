"use client";

import { hasLocale, useLocale, useTranslations } from "next-intl";
import { startTransition, useOptimistic } from "react";
import { Segmented } from "@/components/ui/segmented";
import { useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

/** The address bar's path without its locale prefix (/en/login → /login). */
function pathWithoutLocale(): string {
  const [, first, ...rest] = location.pathname.split("/");
  if (hasLocale(routing.locales, first)) return `/${rest.join("/")}`;
  return location.pathname;
}

/** Switches language while keeping the current path (e.g. /login ↔ /en/login). */
export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const router = useRouter();
  const [shown, setShown] = useOptimistic(useLocale() as Locale);

  function onChange(next: Locale) {
    // Read from the address bar, not usePathname(): the 3D lobby shows an
    // open car's page there while the router's URL stays the hall's, and the
    // switch should land on that car's page (spec Phase 3, decision 12).
    const pathname = pathWithoutLocale();
    startTransition(() => {
      setShown(next);
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <Segmented
      label={t("label")}
      value={shown}
      options={routing.locales.map((l) => ({ value: l, label: t(l) }))}
      onChange={onChange}
    />
  );
}
