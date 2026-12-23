import type { ZodError } from "zod";

export type SaveError =
  | "forbidden"
  | "invalid"
  | "duplicate"
  | "duplicate_vin"
  | "not_found"
  | "needs_cover"
  | "needs_description"
  | "license_required"
  | "spot_taken"
  | "spot_changed"
  | "failed";

/**
 * State of a catalog form. `values` echoes what was typed so the form keeps it
 * after React resets it; `fields` names the inputs that failed validation.
 */
export type SaveState =
  | null
  | { ok: true; id: string }
  | {
      ok: false;
      error: SaveError;
      fields?: string[];
      values?: Record<string, string>;
    };

/** Raw string fields of a submitted form. */
export function readFields<const N extends string>(
  formData: FormData,
  names: readonly N[],
): Record<N, string> {
  return Object.fromEntries(
    names.map((name) => [name, String(formData.get(name) ?? "")]),
  ) as Record<N, string>;
}

/** Input names for the failed fields: path ["name", "vi"] is the input `nameVi`. */
export function failedFields(error: ZodError): string[] {
  const names = error.issues.map((issue) =>
    issue.path
      .map((part, i) => {
        const word = String(part);
        return i === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(""),
  );
  return [...new Set(names)];
}

/** A whole-number field: blank or non-numeric text becomes NaN so validation rejects it. */
export function integerField(value: string): number {
  const v = value.trim();
  return /^-?\d+$/.test(v) ? Number(v) : Number.NaN;
}

/** A whole-number field that may be left blank: blank is null, other non-numeric text is NaN. */
export function optionalIntegerField(value: string): number | null {
  return value.trim() === "" ? null : integerField(value);
}

/** A decimal field (dot or comma): non-numeric text becomes NaN so validation rejects it. */
export function decimalField(value: string): number {
  const v = value.trim().replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : Number.NaN;
}

/** A decimal field that may be left blank. */
export function optionalDecimalField(value: string): number | null {
  return value.trim() === "" ? null : decimalField(value);
}

/** A failed state that also carries what was typed; other states pass through. */
export function withValues(
  state: SaveState,
  values: Record<string, string>,
): SaveState {
  return state && !state.ok ? { ...state, values } : state;
}
