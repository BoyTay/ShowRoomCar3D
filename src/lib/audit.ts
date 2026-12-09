import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database";

export type AuditEntry = {
  actorId: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: Json;
};

/**
 * Appends to audit_logs. Needs the admin client: API roles have no insert grant.
 * Throws so a sensitive change never goes unrecorded silently.
 */
export async function writeAudit(
  db: SupabaseClient<Database>,
  entry: AuditEntry,
): Promise<void> {
  const { error } = await db.from("audit_logs").insert({
    actor_id: entry.actorId,
    action: entry.action,
    entity: entry.entity,
    entity_id: entry.entityId ?? null,
    details: entry.details ?? {},
  });
  if (error) throw new Error(`audit_logs insert failed: ${error.message}`);
}
