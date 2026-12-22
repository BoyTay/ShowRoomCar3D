import * as React from "react";
import { cn } from "cn";

/** Holds the place of content that is loading: give it that content's size. */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      data-slot="skeleton"
      className={cn(
        "bg-border animate-pulse rounded-sm motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

export { Skeleton };
