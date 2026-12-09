/**
 * PostgREST `or=` filter matching `term` as a case-insensitive substring of any
 * column. The term is escaped twice: for LIKE (\ % _) and for PostgREST's
 * double-quoted values (\ "), so commas, dots and brackets cannot break the filter.
 */
export function ilikeAnyFilter(
  columns: readonly string[],
  term: string,
): string | null {
  const trimmed = term.trim();
  if (!trimmed) return null;
  const like = trimmed.replace(/[\\%_]/g, (m) => `\\${m}`);
  const quoted = like.replace(/[\\"]/g, (m) => `\\${m}`);
  return columns.map((c) => `${c}.ilike."%${quoted}%"`).join(",");
}
