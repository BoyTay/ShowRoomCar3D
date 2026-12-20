import { publicEnv } from "@/lib/env";

export type AssetBucket = "car-models" | "car-media";

/**
 * Public URL of a Storage object. Every public file URL is built here so moving
 * to a CDN later only changes this function. Absolute URLs pass through as-is.
 */
export function publicAssetUrl(bucket: AssetBucket, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${bucket}/${path.replace(/^\/+/, "")}`;
}
