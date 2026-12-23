"use client";

import { useTranslations } from "next-intl";
import { FormAlert } from "@/components/auth/form-alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SaveState } from "@/lib/admin/catalog-form";
import { Select } from "@/components/ui/select";

/** Short fields in pairs; long text, notes and the button take the whole row. */
export const FORM_GRID =
  "grid max-w-2xl items-start gap-x-5 gap-y-4 sm:grid-cols-2 [&>:has(textarea)]:col-span-full [&>[role]]:col-span-full [&>button]:col-span-full [&>button]:justify-self-start [&>p]:col-span-full";

/** One field per row, for the narrow form beside a list. */
export const PANEL_FORM = "flex max-w-xl flex-col gap-4 [&>button]:self-start";

/** What the user typed in a failed submit, else the saved value. */
export function typed(state: SaveState, name: string, saved: string): string {
  return state && !state.ok && state.values
    ? (state.values[name] ?? "")
    : saved;
}

function isInvalid(state: SaveState, name: string): boolean {
  return !!state && !state.ok && !!state.fields?.includes(name);
}

type FieldProps = {
  id: string;
  name: string;
  label: string;
  state: SaveState;
  saved: string;
  hint?: string;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
  inputMode?: "numeric" | "decimal";
  pattern?: string;
  type?: "text" | "url" | "date";
};

function FieldFrame({
  id,
  label,
  hint,
  invalid,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  invalid: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("AdminCatalog.common");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-muted-foreground text-xs">
          {hint}
        </p>
      ) : null}
      {invalid ? (
        <p id={`${id}-error`} className="text-destructive text-xs">
          {t("fieldInvalid")}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint: string | undefined, invalid: boolean) {
  return (
    [hint ? `${id}-hint` : null, invalid ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

export function TextField({
  id,
  name,
  label,
  state,
  saved,
  hint,
  ...input
}: FieldProps) {
  const invalid = isInvalid(state, name);
  return (
    <FieldFrame id={id} label={label} hint={hint} invalid={invalid}>
      <Input
        id={id}
        name={name}
        defaultValue={typed(state, name, saved)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, hint, invalid)}
        {...input}
      />
    </FieldFrame>
  );
}

export function TextAreaField({
  id,
  name,
  label,
  state,
  saved,
  hint,
  maxLength,
}: FieldProps) {
  const invalid = isInvalid(state, name);
  return (
    <FieldFrame id={id} label={label} hint={hint} invalid={invalid}>
      <Textarea
        id={id}
        name={name}
        rows={3}
        maxLength={maxLength}
        defaultValue={typed(state, name, saved)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, hint, invalid)}
      />
    </FieldFrame>
  );
}

export function SelectField({
  id,
  name,
  label,
  state,
  saved,
  options,
}: Pick<FieldProps, "id" | "name" | "label" | "state" | "saved"> & {
  options: { value: string; label: string }[];
}) {
  const invalid = isInvalid(state, name);
  return (
    <FieldFrame id={id} label={label} invalid={invalid}>
      <Select
        id={id}
        name={name}
        required
        defaultValue={typed(state, name, saved)}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, undefined, invalid)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </FieldFrame>
  );
}

/** Result of the last submit: success message or the error for its code. */
export function SaveStatus({
  state,
  success,
}: {
  state: SaveState;
  success: string;
}) {
  const t = useTranslations("AdminCatalog.common");
  if (!state) return null;
  return (
    <FormAlert tone={state.ok ? "success" : "error"}>
      {state.ok ? success : t(`errors.${state.error}`)}
    </FormAlert>
  );
}
