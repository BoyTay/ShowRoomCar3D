import { beforeEach, describe, expect, it, vi } from "vitest";

const CAR = "00000000-0000-4000-8000-0000000000c1";
const STAFF = "00000000-0000-4000-8000-0000000000a1";
const BRAND = "00000000-0000-4000-8000-0000000000b1";

const mocks = vi.hoisted(() => ({
  tags: [] as string[],
  existing: true,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  refresh: vi.fn(),
  updateTag: vi.fn((tag: string) => {
    mocks.tags.push(tag);
  }),
}));
vi.mock("next-intl/server", () => ({ getLocale: vi.fn(async () => "vi") }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/require-staff", () => {
  class ForbiddenError extends Error {}
  return {
    ForbiddenError,
    requireStaff: vi.fn(async () => ({ id: STAFF, role: "staff" })),
  };
});
vi.mock("@/lib/audit", () => ({ writeAudit: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: vi.fn(() => ({})),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async () => ({ data: BRAND, error: null }),
    from: () => {
      const builder = {
        insert: () => builder,
        update: () => builder,
        delete: () => builder,
        eq: () => builder,
        select: () => builder,
        single: async () => ({ data: { id: BRAND }, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: mocks.existing ? [{ id: BRAND }] : [], error: null }),
      };
      return builder;
    },
  })),
}));

import { saveBrand } from "@/app/[locale]/admin/brands/actions";
import {
  deleteOption,
  saveModel,
  saveOption,
} from "@/app/[locale]/admin/models/actions";
import { invalidateCar, invalidateCatalog } from "@/lib/catalog/cache";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const brand = (id: string) =>
  form({ id, name: "Ferrari", slug: "ferrari", country: "Italy" });
const model = (id: string) =>
  form({ id, brandId: BRAND, name: "Roma", slug: "roma", bodyType: "coupe" });

beforeEach(() => {
  mocks.tags.length = 0;
  mocks.existing = true;
});

describe("cache tags", () => {
  it("invalidateCar expires the car by id and the cached misses", () => {
    invalidateCar(CAR);
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });

  it("invalidateCatalog expires every cached public car and the lobby", () => {
    invalidateCatalog();
    expect(mocks.tags).toEqual(["cars", "lobby"]);
  });
});

describe("brand and model edits", () => {
  it("renaming a brand expires every cached car", async () => {
    expect(await saveBrand(null, brand(BRAND))).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual(["cars", "lobby"]);
  });

  it("creating a brand leaves the cache alone", async () => {
    expect(await saveBrand(null, brand(""))).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual([]);
  });

  it("a brand that is not found expires nothing", async () => {
    mocks.existing = false;
    expect(await saveBrand(null, brand(BRAND))).toMatchObject({
      ok: false,
      error: "not_found",
    });
    expect(mocks.tags).toEqual([]);
  });

  it("editing a model expires every cached car; creating one does not", async () => {
    expect(await saveModel(null, model(BRAND))).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual(["cars", "lobby"]);
    mocks.tags.length = 0;
    await saveModel(null, model(""));
    expect(mocks.tags).toEqual([]);
  });
});

describe("configuration option edits", () => {
  it("saving an option expires the cached 3D rooms", async () => {
    const result = await saveOption(
      null,
      form({
        modelId: BRAND,
        type: "paint",
        nameVi: "Xanh",
        nameEn: "Blue",
        priceDelta: "0",
        materialKey: "body_paint",
        valueHex: "#0000FF",
      }),
    );
    expect(result).toMatchObject({ ok: true });
    expect(mocks.tags).toContain("cars");
  });

  it("deleting an option does too", async () => {
    expect(await deleteOption(null, form({ id: BRAND }))).toMatchObject({
      ok: true,
    });
    expect(mocks.tags).toContain("cars");
  });
});
