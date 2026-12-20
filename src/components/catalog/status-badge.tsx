import { useTranslations } from "next-intl";
import { cn } from "cn";
import type { CarStatus } from "@/lib/catalog/status";
import { statusBadge } from "@/lib/catalog/status";

const TONES = {
  holding: "bg-amber-500/15 text-amber-900 dark:text-amber-200",
  reserved: "bg-blue-500/15 text-blue-900 dark:text-blue-200",
  sold: "bg-neutral-500/20 text-neutral-900 dark:text-neutral-200",
} as const;

/** Status pill for non-available cars; renders nothing for available ones. */
export function StatusBadge({
  status,
  className,
}: {
  status: CarStatus;
  className?: string;
}) {
  const t = useTranslations("Cars.status");
  const badge = statusBadge(status);
  if (!badge) return null;
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
        TONES[badge],
        className,
      )}
    >
      {t(badge)}
    </span>
  );
}
