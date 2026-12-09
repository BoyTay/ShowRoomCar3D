/** Result of a Server Action that does not redirect. */
export type ActionResult<E extends string = string> =
  { ok: true } | { ok: false; error: E };
