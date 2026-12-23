"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { CONTACT_ID } from "@/lib/showroom";
import { cn } from "@/lib/utils";

type Place = "bar" | "menu";

const LINK: Record<Place, string> = {
  bar: "text-muted-foreground hover:text-foreground aria-[current]:text-foreground relative flex h-11 items-center px-3 text-[0.9375rem] font-medium transition-colors",
  menu: "font-heading aria-[current]:text-selected flex min-h-15 items-center text-[1.75rem] font-semibold",
};

/** The line under the current link. Its name lets it slide to the next one. */
const Mark = () => (
  <span className="bg-selected absolute inset-x-3 bottom-1 h-0.5 [view-transition-name:nav-mark]" />
);

/** The site's main links, without the mark on the current one. */
export function SiteLinks({
  place,
  path,
  onNavigate,
}: {
  place: Place;
  path?: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations("Header");
  const className = LINK[place];
  return (
    <nav
      aria-label={t("nav")}
      className={cn(place === "bar" ? "flex gap-1" : "flex flex-col")}
    >
      <Link
        href="/"
        // Not from the admin: each save there refreshes the page, and the
        // prefetch that follows would rebuild the hall between two saves and
        // keep it, a minute long, without the second one.
        prefetch={path && !path.startsWith("/admin") ? undefined : false}
        className={className}
        aria-current={path === "/" ? "page" : undefined}
        onClick={onNavigate}
      >
        {t("hall")}
        {place === "bar" && path === "/" ? <Mark /> : null}
      </Link>
      <Link
        href="/cars"
        className={className}
        aria-current={
          path === "/cars"
            ? "page"
            : path?.startsWith("/cars/")
              ? "true"
              : undefined
        }
        onClick={onNavigate}
      >
        {t("cars")}
        {place === "bar" && path?.startsWith("/cars") ? <Mark /> : null}
      </Link>
      <a href={`#${CONTACT_ID}`} className={className} onClick={onNavigate}>
        {t("contact")}
      </a>
    </nav>
  );
}

/** Reads the path, which a prerendered page may not know: render in <Suspense>. */
export function SiteNav(props: { place: Place; onNavigate?: () => void }) {
  return <SiteLinks {...props} path={usePathname()} />;
}
