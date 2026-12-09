import { publicEnv } from "@/lib/env";

/** Absolute URL on this site, e.g. absoluteUrl("/auth/callback?next=/account"). */
export function absoluteUrl(path: string): string {
  return new URL(path, publicEnv().NEXT_PUBLIC_SITE_URL).toString();
}
