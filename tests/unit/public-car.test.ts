import { beforeEach, describe, expect, it, vi } from "vitest";

const CAR = "00000000-0000-4000-8000-0000000000c1";

const mocks = vi.hoisted(() => ({
  row: null as Record<string, unknown> | null,
  filters: [] as [string, unknown][],
  tags: [] as string[],
  lives: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  cacheTag: vi.fn((...tags: string[]) => {
    mocks.tags.push(...tags);
  }),
  cacheLife: vi.fn((profile: unknown) => {
    mocks.lives.push(profile);
  }),
}));
vi.mock("@/lib/supabase/public", () => ({
  createPublicSupabase: vi.fn(() => ({
    from: () => {
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => {
          mocks.filters.push([column, value]);
          return builder;
        },
        order: () => builder,
        maybeSingle: async () => ({ data: mocks.row, error: null }),
      };
      return builder;
    },
  })),
}));

import { getPublicCarDetail } from "@/lib/catalog/public";

const row = {
  id: CAR,
  slug: "ferrari-roma-2020",
  is_published: true,
  car_models: { id: "m1", name: "Roma", brands: { id: "b1", name: "Ferrari" } },
  car_specs: null,
  car_media: [{ id: "i1", type: "image", url: "cars/x/cover/a.webp" }],
};

beforeEach(() => {
  mocks.row = null;
  mocks.filters.length = 0;
  mocks.tags.length = 0;
  mocks.lives.length = 0;
});

describe("getPublicCarDetail", () => {
  it("asks for a published car by slug, explicitly, not only through RLS", async () => {
    mocks.row = row;
    await getPublicCarDetail("ferrari-roma-2020");
    expect(mocks.filters).toContainEqual(["slug", "ferrari-roma-2020"]);
    expect(mocks.filters).toContainEqual(["is_published", true]);
  });

  it("returns the car with its brand, model and media", async () => {
    mocks.row = row;
    const detail = await getPublicCarDetail("ferrari-roma-2020");
    expect(detail).toMatchObject({
      car: { id: CAR, slug: "ferrari-roma-2020" },
      brand: { name: "Ferrari" },
      model: { name: "Roma" },
      specs: null,
      media: [{ id: "i1" }],
    });
  });

  it("tags a published car by catalog, slug and id and keeps it for minutes", async () => {
    mocks.row = row;
    await getPublicCarDetail("ferrari-roma-2020");
    expect(mocks.tags).toEqual([
      "cars",
      "car:ferrari-roma-2020",
      `car-id:${CAR}`,
    ]);
    expect(mocks.lives).toEqual(["minutes"]);
  });

  it("returns null for an unknown or hidden slug and caches that only briefly", async () => {
    mocks.row = null;
    expect(await getPublicCarDetail("nope")).toBeNull();
    // A miss never carries a car tag: only the one dropped when a car appears.
    expect(mocks.tags).toEqual(["car-misses"]);
    expect(mocks.lives).toEqual(["seconds"]);
  });
});
