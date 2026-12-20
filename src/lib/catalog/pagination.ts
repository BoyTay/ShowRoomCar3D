/** PostgREST error code for a range that starts past the last row. */
export const RANGE_NOT_SATISFIABLE = "PGRST103";

type DbError = { code?: string; message: string };

/**
 * Runs a ranged, counted query. A page beyond the last row is not an error for the caller: it
 * gets no items and the real total (from `count`, a head-only copy of the same query), so the
 * page can offer a link back. Any other error is thrown.
 */
export async function pageOrEmpty<T>(
  page: PromiseLike<{
    data: T[] | null;
    count: number | null;
    error: DbError | null;
  }>,
  count: () => PromiseLike<{ count: number | null; error: DbError | null }>,
): Promise<{ items: T[]; total: number }> {
  const { data, count: total, error } = await page;
  if (!error) return { items: data ?? [], total: total ?? 0 };
  if (error.code !== RANGE_NOT_SATISFIABLE) throw error;

  const { count: all, error: countError } = await count();
  if (countError) throw countError;
  return { items: [], total: all ?? 0 };
}
