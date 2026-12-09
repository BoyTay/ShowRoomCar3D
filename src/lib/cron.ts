import { timingSafeEqual } from "node:crypto";

/** Constant-time check of the `x-cron-secret` header used by scheduled jobs. */
export function verifyCronSecret(request: Request, secret: string): boolean {
  const given = request.headers.get("x-cron-secret");
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
