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
 * A list with a form next to it: beside it on a wide screen, above it
 * elsewhere, where the form is what was just asked for.
 */
export function ListWithPanel({
  panel,
  children,
}: {
  panel: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid items-start gap-6",
        panel && "xl:grid-cols-[minmax(0,1fr)_25rem]",
      )}
    >
      {panel ? <div className="min-w-0 xl:order-last">{panel}</div> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Rows between hairlines in one frame. */
export function RowList({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y overflow-hidden rounded-lg border">{children}</ul>
  );
}

/** One row; `current` while the form beside the list is about it. */
export function Row({
  current,
  children,
}: {
  current?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      aria-current={current || undefined}
      className="hover:bg-muted/50 aria-[current]:bg-muted flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors"
    >
      {children}
    </li>
  );
}

const TONES = {
  good: "border-success/40 bg-success/10 text-success",
  missing: "border-warning/40 bg-warning/10 text-warning",
  strong: "border-foreground/40 bg-background text-foreground",
  plain: "border-border bg-muted text-muted-foreground",
} as const;

/** A short state in a table: done, still missing, or a plain fact. */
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

/** Filters of a list, each with how many it holds. */
export function FilterTabs({
  label,
  items,
}: {
  label: string;
  items: { href: Href; text: string; count: number; current: boolean }[];
}) {
  return (
    <nav
      aria-label={label}
      className="flex [scrollbar-width:none] gap-1 overflow-x-auto rounded-lg border p-2"
    >
      {items.map(({ href, text, count, current }) => (
        <Link
          key={text}
          href={href}
          aria-current={current ? "true" : undefined}
          className="text-muted-foreground hover:text-foreground aria-[current]:bg-border aria-[current]:text-foreground flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3.5 text-[0.9375rem] font-medium whitespace-nowrap outline-offset-[-2px] transition-colors lg:h-10"
        >
          {text}
          <span className="text-muted-foreground font-normal tabular-nums">
            {count}
          </span>
        </Link>
      ))}
    </nav>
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
