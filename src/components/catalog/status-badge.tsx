import { useTranslations } from "next-intl";
import { cn } from "cn";
import type { CarStatus } from "@/lib/catalog/status";
import { statusBadge } from "@/lib/catalog/status";

const TONES = {
  holding: "border-warning/40 bg-warning/10 text-warning",
  reserved: "border-info/40 bg-info/10 text-info",
  sold: "border-border bg-muted text-muted-foreground",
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
        "inline-flex rounded-sm border px-2 py-0.5 text-xs font-medium",
        TONES[badge],
        className,
      )}
    >
      {t(badge)}
    </span>
  );
}
