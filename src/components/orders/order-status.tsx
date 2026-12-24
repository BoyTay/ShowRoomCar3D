import { useTranslations } from "next-intl";
import { cn } from "cn";
import type { OrderStatus } from "@/lib/orders/state";

const TONES: Record<OrderStatus, string> = {
  pending_payment: "border-warning/40 bg-warning/10 text-warning",
  deposit_paid: "border-success/40 bg-success/10 text-success",
  completed: "border-success/40 bg-success/10 text-success",
  refunded: "border-info/40 bg-info/10 text-info",
  cancelled: "border-border bg-muted text-muted-foreground",
  expired: "border-border bg-muted text-muted-foreground",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("Orders.status");
  return (
    <span
      className={cn(
        "inline-flex rounded-sm border px-2 py-0.5 text-xs font-medium",
        TONES[status],
      )}
    >
      {t(status)}
    </span>
  );
}
