import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { ComponentProps, ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Href = ComponentProps<typeof Link>["href"];

export function BackLink({
  href,
  children,
}: {
  href: Href;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "-ml-3 self-start",
      )}
    >
      <IconChevronLeft aria-hidden="true" />
      {children}
    </Link>
  );
}

/** A page's title with a line under it. */
export function PageHead({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h1 className="text-[1.75rem] leading-tight">{title}</h1>
      <p className="text-muted-foreground mt-1">{children}</p>
    </div>
  );
}

/**
 * A table that scrolls sideways on its own on narrow screens. From the desktop
 * width up its header row stays in sight under the admin's bar.
 */
export function AdminTable({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-lg border lg:overflow-visible">
      <table className="[&_thead_th]:bg-muted [&_thead_th]:text-muted-foreground [&_tbody_tr:hover]:bg-muted/50 w-full text-left text-sm [&_tbody_tr]:border-t [&_td]:px-3 [&_td]:py-2 [&_th]:px-3 [&_thead_th]:h-10 [&_thead_th]:font-medium [&_thead_th]:whitespace-nowrap lg:[&_thead_th]:sticky lg:[&_thead_th]:top-(--header-height) lg:[&_thead_th]:z-10">
        {children}
      </table>
    </div>
  );
}

const TONES = {
  good: "border-success/40 bg-success/10 text-success",
  missing: "border-warning/40 bg-warning/10 text-warning",
  plain: "border-border bg-muted text-muted-foreground",
} as const;

/** A short state in a table: done, still missing, or neither. */
export function Pill({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap [&_svg]:size-4",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Previous and next page, with where we are between them. */
export function Pager({
  label,
  prev,
  next,
}: {
  label: string;
  prev: { href: Href; label: string } | null;
  next: { href: Href; label: string } | null;
}) {
  const button = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center gap-3 text-sm"
    >
      {prev ? (
        <Link href={prev.href} className={button}>
          <IconChevronLeft aria-hidden="true" />
          {prev.label}
        </Link>
      ) : null}
      <span className="text-muted-foreground">{label}</span>
      {next ? (
        <Link href={next.href} className={button}>
          {next.label}
          <IconChevronRight aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
