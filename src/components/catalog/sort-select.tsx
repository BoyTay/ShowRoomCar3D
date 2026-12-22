"use client";

import type { ComponentProps } from "react";
import { Select } from "@/components/ui/select";

/** Sorts at once when picked; without JS the filter form's button sends it. */
export function SortSelect(props: ComponentProps<typeof Select>) {
  return (
    <Select
      {...props}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    />
  );
}
