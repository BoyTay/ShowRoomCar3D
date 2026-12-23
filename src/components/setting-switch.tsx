"use client";

/** For a checkbox with `role="switch"`. */
export const SWITCH_CLASS =
  "border-input bg-background before:bg-muted-foreground checked:bg-primary checked:before:bg-primary-foreground h-6.5 w-11 shrink-0 cursor-pointer appearance-none rounded-full border before:m-[3px] before:block before:size-4.5 before:rounded-full before:transition-[translate] checked:before:translate-x-4.5";

/** A row of the settings: what it does, and a switch. */
export function SettingSwitch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-[0.9375rem]">
      <span>
        {label}
        <span className="text-muted-foreground block text-sm">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.checked)}
        className={SWITCH_CLASS}
      />
    </label>
  );
}
