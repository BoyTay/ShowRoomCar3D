import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import { FIELD_CLASS } from "./field-class";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        FIELD_CLASS,
        "file:text-foreground placeholder:text-muted-foreground read-only:bg-muted h-11 px-3 file:mr-3 file:h-full file:border-0 file:bg-transparent file:text-sm file:font-medium lg:h-10",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
