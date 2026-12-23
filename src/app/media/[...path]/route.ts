import { imageStorageUrl } from "@/lib/assets";

const YEAR = 31_536_000;
const MONTH = 2_678_400;

/**
 * Car photos under the site's own address (see publicAssetUrl). A phone then
 * needs no second connection before the main photo, and Vercel's CDN keeps the
 * file. A plain rewrite would not do: Storage sets a cookie on every response,
 * and answers with a cookie are not cached.
 *
 * Every upload gets a fresh name, so a copy never goes stale.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/media/[...path]">,
) {
  const url = imageStorageUrl((await params).path);
  if (!url) return new Response(null, { status: 404 });

  const upstream = await fetch(url, { cache: "no-store" });
  if (!upstream.ok) {
    // Read the short error to free the connection: Next's fetch keeps a second
    // copy of the body, and cancelling this one waits for that for ever.
    await upstream.arrayBuffer();
    // Storage answers 400 for a missing object.
    const status = upstream.status < 500 ? 404 : 502;
    return new Response(null, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const headers = new Headers({
    "Cache-Control": `public, max-age=${YEAR}, immutable`,
    // A deleted photo leaves the CDN within a month.
    "CDN-Cache-Control": `max-age=${MONTH}`,
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["Content-Type", "Content-Length"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { headers });
}
