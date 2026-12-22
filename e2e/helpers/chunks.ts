import type { Page, Route } from "@playwright/test";

/**
 * A message of three.js's renderer: it survives minification, and only the
 * lazy three.js chunk carries it. The bare class name is too broad: the
 * panorama viewer's own small chunk, which is loaded up front on the detail
 * page, names it too (it imports three.js itself on demand).
 */
export const THREE_MARKER = "THREE.WebGLRenderer";

const JS_CHUNKS = "**/_next/static/chunks/**/*.js*";

/** The value of `name` in an HTML start tag, entities for "&" decoded. */
function attribute(tag: string, name: string): string | null {
  const value = new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag)?.[1];
  return value?.replaceAll("&amp;", "&") ?? null;
}

/** `<link rel="preload" as="script" fetchpriority="low">` in a page's HTML. */
export function lowPreloadUrls(html: string): string[] {
  return [...html.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => tag)
    .filter(
      (tag) =>
        attribute(tag, "rel") === "preload" &&
        attribute(tag, "as") === "script" &&
        attribute(tag, "fetchpriority") === "low",
    )
    .flatMap((tag) => attribute(tag, "href") ?? []);
}

/**
 * Every script a page's HTML makes the browser fetch up front: `<script src>`,
 * `<link rel="modulepreload">` and `<link rel="preload" as="script">`.
 */
export function initialScriptUrls(html: string): string[] {
  const urls = new Set<string>();
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    if (/^<script/i.test(tag)) {
      const src = attribute(tag, "src");
      if (src) urls.add(src);
      continue;
    }
    const rel = attribute(tag, "rel")?.toLowerCase();
    const isScript =
      rel === "modulepreload" ||
      (rel === "preload" && attribute(tag, "as")?.toLowerCase() === "script");
    const href = attribute(tag, "href");
    if (isScript && href) urls.add(href);
  }
  return [...urls];
}

/**
 * Makes every chunk that carries three.js fail to load, as a dropped connection
 * would. Chunks are told apart by content, since their names are hashes.
 */
export async function blockThreeChunks(page: Page) {
  const blocked: string[] = [];
  const handler = async (route: Route) => {
    const response = await route.fetch();
    if (!(await response.text()).includes(THREE_MARKER))
      return route.fulfill({ response });
    blocked.push(route.request().url());
    return route.abort("connectionfailed");
  };
  await page.route(JS_CHUNKS, handler);
  return {
    /** URLs refused so far. */
    blocked,
    /** Lets the chunks through again. */
    unblock: () => page.unroute(JS_CHUNKS, handler),
  };
}
