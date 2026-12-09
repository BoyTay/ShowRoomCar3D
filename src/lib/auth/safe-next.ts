const PROBE_ORIGIN = "http://next.invalid";
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Returns `next` only when it is a same-site path ("/something"); anything that could
 * leave the site (absolute URLs, protocol-relative "//host", backslash tricks, control
 * characters that URL parsers strip such as "/\t/evil.com") yields `fallback`.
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
    if (CONTROL_CHARS.test(candidate)) return fallback;
    // Last line of defence: resolve it the way a browser would.
    if (new URL(candidate, PROBE_ORIGIN).origin !== PROBE_ORIGIN)
      return fallback;
  }
  return next;
}
