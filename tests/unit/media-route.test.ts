import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/media/[...path]/route";

const get = (...path: string[]) =>
  GET(new Request("http://localhost:3000/media"), {
    params: Promise.resolve({ path }),
  });

beforeAll(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_x";
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /media", () => {
  it("passes the photo on, cacheable and without Storage's cookie", async () => {
    const fetched = vi.fn(
      async () =>
        new Response("photo", {
          headers: {
            "Content-Type": "image/webp",
            "Cache-Control": "public, max-age=3600",
            "Set-Cookie": "__cf_bm=x",
          },
        }),
    );
    vi.stubGlobal("fetch", fetched);
    const res = await get("cars", "1", "a.webp");
    expect(fetched).toHaveBeenCalledWith(
      "http://127.0.0.1:54321/storage/v1/object/public/car-media/cars/1/a.webp",
      expect.anything(),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("photo");
    expect(res.headers.get("Content-Type")).toBe("image/webp");
    expect(res.headers.get("Cache-Control")).toContain("immutable");
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("asks Storage for images only", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    expect((await get("cars", "1", "a.mp4")).status).toBe(404);
    expect((await get("..", "car-models", "a.webp")).status).toBe(404);
    expect(fetched).not.toHaveBeenCalled();
  });

  it.each([
    [400, 404],
    [503, 502],
  ])("does not cache a failure (%i)", async (upstream, status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: upstream })),
    );
    const res = await get("cars", "1", "a.webp");
    expect(res.status).toBe(status);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
