/**
 * Returns `next` only when it is a same-site path ("/something"); anything that could
 * leave the site (absolute URLs, protocol-relative "//host", backslash tricks) yields `fallback`.
 */
export function safeNextPath(
  next: string | null | undefined,
  fallback = "/",
): string {
  if (!next) return fallback;
  let decoded: string;
  try {
    decoded = decodeURIComponent(next);
  } catch {
    return fallback;
  }
  for (const candidate of [next, decoded]) {
    if (!candidate.startsWith("/")) return fallback;
    if (candidate.startsWith("//") || candidate.includes("\\")) return fallback;
  }
  return next;
}
