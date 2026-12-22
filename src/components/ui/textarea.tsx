import * as React from "react";
import { cn } from "cn";
import { FIELD_CLASS } from "./field-class";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(FIELD_CLASS, "min-h-20 px-3 py-2", className)}
      {...props}
    />
  );
}

export { Textarea };
