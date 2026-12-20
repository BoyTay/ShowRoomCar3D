"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const ITEMS = [
  { href: "/account/profile", key: "profile" },
  { href: "/account/favorites", key: "favorites" },
] as const;

export function AccountNav() {
  const t = useTranslations("Account.nav");
  const pathname = usePathname();

  return (
    <nav aria-label={t("label")} className="flex gap-4 text-sm">
      {ITEMS.map(({ href, key }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? "page" : undefined}
          className="underline-offset-4 hover:underline aria-[current=page]:font-semibold aria-[current=page]:underline"
        >
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
