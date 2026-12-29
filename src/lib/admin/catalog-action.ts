import "server-only";
import { writeAudit, type AuditEntry } from "@/lib/audit";
import { type CurrentUser } from "@/lib/auth/current-user";
import { ForbiddenError, requireStaff } from "@/lib/auth/require-staff";
import { allow } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";
import type { SaveState } from "./catalog-form";

/**
 * The staff member behind the request, or null when the caller is not staff.
 * Every staff action asks this first, so their limit is counted here; only a
 * script reaches it, and gets an error.
 */
export async function staffOrNull(): Promise<CurrentUser | null> {
  let user: CurrentUser;
  try {
    user = await requireStaff();
  } catch (error) {
    if (error instanceof ForbiddenError) return null;
    throw error;
  }
  if (!(await allow("staff", user.id))) throw new Error("too many requests");
  return user;
}

type DbError = { code?: string; message: string };

/**
 * Maps a database error to a form state: 23505 (unique) is "duplicate", 23503
 * (unknown foreign key) and P0002 (row gone) are "not_found"; anything else is
 * logged and shown as a generic failure.
 */
export function dbFailure(action: string, error: DbError): SaveState {
  if (error.code === "23505") return { ok: false, error: "duplicate" };
  if (error.code === "23503" || error.code === "P0002")
    return { ok: false, error: "not_found" };
  console.error(`${action} failed`, error);
  return { ok: false, error: "failed" };
}

/**
 * Records a change in audit_logs (needs the admin client: API roles cannot
 * insert). Returns a failed state when the record could not be written; the
 * change itself has already been saved by then.
 */
export async function auditOrFailed(
  entry: AuditEntry,
): Promise<SaveState | null> {
  try {
    await writeAudit(createAdminSupabase(), entry);
    return null;
  } catch (error) {
    console.error(`${entry.action} audit failed`, error);
    return { ok: false, error: "failed" };
  }
}
