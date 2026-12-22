"use client";

import { hasLocale, useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { Select } from "@/components/ui/select";

/** The address bar's path without its locale prefix (/en/login → /login). */
function pathWithoutLocale(): string {
  const [, first, ...rest] = location.pathname.split("/");
  if (hasLocale(routing.locales, first)) return `/${rest.join("/")}`;
  return location.pathname;
}

/** Switches language while keeping the current path (e.g. /login ↔ /en/login). */
export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function onChange(next: Locale) {
    // Read from the address bar, not usePathname(): the 3D lobby shows an
    // open car's page there while the router's URL stays the hall's, and the
    // switch should land on that car's page (spec Phase 3, decision 12).
    const pathname = pathWithoutLocale();
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">{t("label")}</span>
      <Select
        className="lg:text-muted-foreground lg:hover:text-foreground w-auto text-[0.9375rem] lg:border-transparent lg:bg-transparent"
        value={locale}
        disabled={isPending}
        onChange={(e) => onChange(e.target.value as Locale)}
        aria-label={t("label")}
      >
        {routing.locales.map((l) => (
          <option key={l} value={l}>
            {t(l)}
          </option>
        ))}
      </Select>
    </label>
  );
}
