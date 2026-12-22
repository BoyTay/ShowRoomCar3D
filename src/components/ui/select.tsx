import * as React from "react";
import { cn } from "cn";
import { FIELD_CLASS } from "./field-class";

/** A native select: it works before and without JavaScript. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="select"
      className={cn(
        FIELD_CLASS,
        "h-11 cursor-pointer px-2.5 lg:h-10",
        className,
      )}
      {...props}
    />
  );
}

export { Select };
