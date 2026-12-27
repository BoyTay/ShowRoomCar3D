import { useTranslations } from "next-intl";
import type { shownBooking } from "@/lib/bookings/slots";
import { cn } from "@/lib/utils";

type Shown = ReturnType<typeof shownBooking>;

const TONES: Record<Shown, string> = {
  pending: "border-warning/40 bg-warning/10 text-warning",
  confirmed: "border-success/40 bg-success/10 text-success",
  completed: "border-success/40 bg-success/10 text-success",
  rejected: "border-border bg-muted text-muted-foreground",
  cancelled: "border-border bg-muted text-muted-foreground",
  lapsed: "border-border bg-muted text-muted-foreground",
};

export function BookingStatusBadge({ status }: { status: Shown }) {
  const t = useTranslations("Bookings.status");
  return (
    <span
      className={cn(
        "inline-flex rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONES[status],
      )}
    >
      {t(status)}
    </span>
  );
}
