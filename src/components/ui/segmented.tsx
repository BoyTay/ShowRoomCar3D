"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/** One choice of two or three, all in sight: native radios drawn as one bar. */
export function Segmented<T extends string>({
  label,
  hideLabel,
  name,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  /** For screen readers only, where the options speak for themselves. */
  hideLabel?: boolean;
  /** Form field name. Without one the group only calls `onChange`. */
  name?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset disabled={disabled}>
      <legend className={cn("mb-2 text-[0.9375rem]", hideLabel && "sr-only")}>
        {label}
      </legend>
      <div className="border-input grid auto-cols-fr grid-flow-col rounded-lg border p-0.5">
        {options.map((option) => (
          <label key={option.value} className="relative grid">
            <input
              type="radio"
              name={name ?? id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span className="text-muted-foreground peer-not-checked:peer-hover:text-foreground peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-ring grid h-10 place-items-center rounded-md text-[0.9375rem] font-medium transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
