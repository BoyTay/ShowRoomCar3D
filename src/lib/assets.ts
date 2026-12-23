import { publicEnv } from "@/lib/env";

export type AssetBucket = "car-models" | "car-media" | "site-sound";

const IMAGE = /\.(?:avif|jpe?g|png|webp)$/i;

/** Where a public object lives in Storage: the form uploads save. */
export function storageUrl(bucket: AssetBucket, path: string): string {
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${bucket}/${path.replace(/^\/+/, "")}`;
}

/**
 * URL a page uses for a Storage object, given as a path or as the full URL an
 * upload saved. Every one is built here so moving to a CDN later only changes
 * this function. Car photos go through the site's own /media route; models and
 * videos come straight from Storage. Other absolute URLs, and URLs already made
 * here, pass through as-is.
 */
export function publicAssetUrl(bucket: AssetBucket, path: string): string {
  const own = storageUrl(bucket, "");
  const inBucket = path.startsWith(own) ? path.slice(own.length) : path;
  if (/^(?:https?:\/\/|\/media\/)/i.test(inBucket)) return inBucket;
  const clean = inBucket.replace(/^\/+/, "");
  if (bucket === "car-media" && IMAGE.test(clean)) return `/media/${clean}`;
  return storageUrl(bucket, clean);
}

/**
 * Where /media/<segments> reads a car photo from; null for anything that is not
 * a plain image path, so the route cannot reach other files.
 */
export function imageStorageUrl(segments: string[]): string | null {
  const plain = segments.every((part) => /^[\w-][\w.-]*$/.test(part));
  const path = segments.join("/");
  return plain && IMAGE.test(path) ? storageUrl("car-media", path) : null;
}
