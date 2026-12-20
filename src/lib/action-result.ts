import type { GlbIssue } from "@/lib/glb/inspect";

/** Result of a Server Action that does not redirect. */
export type ActionResult<E extends string = string> =
  { ok: true } | { ok: false; error: E };

/** Result of a Server Action that returns data on success. `issues` explains a rejected GLB. */
export type ActionData<E extends string, D> =
  { ok: true; data: D } | { ok: false; error: E; issues?: GlbIssue[] };
