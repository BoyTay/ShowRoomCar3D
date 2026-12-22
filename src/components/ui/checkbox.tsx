import * as React from "react";
import { cn } from "cn";

/**
 * A native checkbox drawn in the site's colours. Put it in a <label> at least
 * 44 px tall on phones: the box itself is 20 px.
 */
function Checkbox({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <input
      type="checkbox"
      data-slot="checkbox"
      className={cn(
        "border-input bg-card checked:border-selected checked:bg-selected after:border-selected-foreground hover:border-foreground checked:hover:border-selected grid size-5 shrink-0 cursor-pointer appearance-none place-content-center rounded-sm border after:hidden after:h-1.5 after:w-2.5 after:-translate-y-px after:-rotate-45 after:border-b-2 after:border-l-2 checked:after:block focus-visible:outline-2 focus-visible:outline-offset-2 forced-colors:appearance-auto",
        className,
      )}
      {...props}
    />
  );
}

export { Checkbox };
