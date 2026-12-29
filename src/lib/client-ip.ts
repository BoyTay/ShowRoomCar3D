/**
 * The visitor's address. Vercel sets this header itself and drops what the
 * visitor sent; behind another host, make sure its proxy does the same.
 */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
}
