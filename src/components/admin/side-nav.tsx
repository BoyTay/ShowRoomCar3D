"use client";

import { IconLayoutSidebarLeftCollapse } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { HpMark } from "@/components/hp-mark";
import { Link, usePathname } from "@/i18n/navigation";
import { MENU_COOKIE } from "@/lib/admin/menu";
import { cn } from "@/lib/utils";

export type NavGroup = {
  /** None for the group on top. */
  label?: string;
  items: { href: string; label: string; icon: ReactNode }[];
};

const ROW =
  "text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 shrink-0 cursor-pointer items-center gap-3 rounded-lg px-3.5 text-[0.9375rem] font-medium whitespace-nowrap outline-offset-[-2px] transition-colors duration-150 [&_svg]:size-5 [&_svg]:shrink-0";

function remember(slim: boolean) {
  document.cookie = `${MENU_COOKIE}=${slim ? "slim" : "wide"}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * The admin's own menu: a dark column on the side that folds down to its icons,
 * and on narrow screens one line that swipes sideways.
 */
export function SideNav({
  groups,
  slim: startSlim,
}: {
  groups: NavGroup[];
  slim: boolean;
}) {
  const t = useTranslations("Admin");
  const path = usePathname();
  const [slim, setSlim] = useState(startSlim);
  const line = useRef<HTMLDivElement>(null);

  // The longest match wins: /admin is the start of every admin page.
  const current = groups
    .flatMap((g) => g.items)
    .filter(({ href }) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  // On a phone the open page's tab may lie outside the line.
  useEffect(() => {
    const box = line.current;
    const tab = box?.querySelector<HTMLElement>("[aria-current]");
    if (box && tab)
      box.scrollLeft = tab.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [current]);

  const text = slim ? "lg:sr-only" : undefined;
  return (
    <div
      ref={line}
      data-slim={slim || undefined}
      className="dark bg-card text-foreground relative z-20 flex [scrollbar-width:none] gap-1 overflow-x-auto px-2.5 py-1.5 [view-transition-name:admin-side] lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:px-3 lg:py-4"
    >
      <Link
        href="/"
        // No prefetch of the hall from the admin (see site-nav.tsx).
        prefetch={false}
        aria-label={t("toSite")}
        title={t("toSite")}
        className={cn(
          "font-heading hover:bg-muted flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3.5 font-semibold whitespace-nowrap outline-offset-[-2px] transition-colors lg:mb-3",
        )}
      >
        <HpMark className="h-5 shrink-0" />
        <span className={cn("max-lg:sr-only", text)}>{t("brand")}</span>
      </Link>
      <nav
        aria-label={t("title")}
        className="flex gap-1 lg:flex-col lg:gap-0.5"
      >
        {groups.map(({ label, items }) => (
          <div
            key={label ?? "top"}
            role={label ? "group" : undefined}
            aria-label={label}
            className="flex gap-1 lg:flex-col lg:gap-0.5"
          >
            {label ? (
              <p
                aria-hidden="true"
                className={cn(
                  "text-muted-foreground mt-3 hidden h-7 items-center px-3.5 text-sm whitespace-nowrap lg:flex",
                  slim && "lg:text-transparent lg:select-none",
                )}
              >
                {label}
              </p>
            ) : null}
            {items.map(({ href, label, icon }) => (
              <Link
                key={href}
                href={href}
                title={slim ? label : undefined}
                aria-current={
                  href === current
                    ? path === href
                      ? "page"
                      : "true"
                    : undefined
                }
                className={cn(
                  ROW,
                  "aria-[current]:bg-border aria-[current]:text-foreground aria-[current]:[&_svg]:text-selected",
                )}
              >
                {icon}
                <span className={text}>{label}</span>
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <button
        type="button"
        aria-expanded={!slim}
        title={slim ? t("menuWide") : undefined}
        onClick={() => {
          setSlim(!slim);
          remember(!slim);
        }}
        className={cn(ROW, "mt-auto hidden lg:flex")}
      >
        <IconLayoutSidebarLeftCollapse
          aria-hidden="true"
          className={cn("transition-transform", slim && "rotate-180")}
        />
        <span className={text}>{t(slim ? "menuWide" : "menuSlim")}</span>
      </button>
    </div>
  );
}
