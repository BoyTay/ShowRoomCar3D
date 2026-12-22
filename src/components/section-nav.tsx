"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export type SectionItem = { href: string; label: string };

/**
 * Pages of one area: a line of tabs, or with `side` a column from the desktop
 * width up. On a narrow screen the line can be swiped sideways.
 */
export function SectionNav({
  label,
  items,
  side = false,
}: {
  label: string;
  items: SectionItem[];
  side?: boolean;
}) {
  const path = usePathname();
  // The longest match wins: /admin is the start of every admin page.
  const current = items
    .filter(({ href }) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav
      aria-label={label}
      className={cn(
        "-mx-5 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b px-5 lg:mx-0 lg:px-0",
        side && "lg:flex-col lg:overflow-visible lg:border-b-0",
      )}
    >
      {items.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={
            href === current ? (path === href ? "page" : "true") : undefined
          }
          className={cn(
            "text-muted-foreground hover:text-foreground aria-[current]:text-foreground flex h-11 shrink-0 items-center px-3 text-[0.9375rem] font-medium outline-offset-[-2px] transition-colors aria-[current]:shadow-[inset_0_-2px_var(--selected)]",
            side &&
              "lg:hover:bg-muted lg:aria-[current]:bg-muted lg:h-10 lg:rounded-lg lg:aria-[current]:shadow-none",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
