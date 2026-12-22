import {
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
} from "@tabler/icons-react";
import * as React from "react";
import { cn } from "cn";

const TONES = {
  success: [IconCircleCheck, "text-success"],
  warning: [IconAlertTriangle, "text-warning"],
  error: [IconAlertTriangle, "text-destructive"],
  info: [IconInfoCircle, "text-info"],
} as const;

/** A message in the page. The icon and the words carry it, not the colour alone. */
function Notice({
  tone,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { tone: keyof typeof TONES }) {
  const [Icon, color] = TONES[tone];
  return (
    <div
      data-slot="notice"
      className={cn(
        "border-input bg-card text-card-foreground flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[0.9375rem]",
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className={cn("mt-px size-5 shrink-0", color)} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export { Notice };
