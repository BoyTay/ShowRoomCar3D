import { beforeEach, describe, expect, it, vi } from "vitest";

const CAR = "00000000-0000-4000-8000-0000000000c1";
const STAFF = "00000000-0000-4000-8000-0000000000a1";

const mocks = vi.hoisted(() => ({
  isPublished: false,
  updates: [] as unknown[],
  audits: [] as string[],
  tags: [] as string[],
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
vi.mock("@/lib/audit", () => ({
  writeAudit: vi.fn(async (_db: unknown, entry: { action: string }) => {
    mocks.audits.push(entry.action);
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: vi.fn(() => ({})),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: () => {
      let updating = false;
      const builder = {
        select: () => builder,
        update: (payload: unknown) => {
          updating = true;
          mocks.updates.push(payload);
          return builder;
        },
        eq: () => builder,
        maybeSingle: async () => ({
          data: { is_published: mocks.isPublished },
          error: null,
        }),
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: updating ? [{ id: CAR }] : null, error: null }),
      };
      return builder;
    },
  })),
}));

import { updateCar } from "@/app/[locale]/admin/cars/actions";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const description = (vi: string, en = "") =>
  form({ id: CAR, part: "description", descriptionVi: vi, descriptionEn: en });

beforeEach(() => {
  mocks.isPublished = false;
  mocks.updates.length = 0;
  mocks.audits.length = 0;
  mocks.tags.length = 0;
});

describe("updateCar: description", () => {
  it("refuses to clear the Vietnamese description of a published car", async () => {
    mocks.isPublished = true;
    const res = await updateCar(null, description("   "));
    expect(res).toMatchObject({ ok: false, error: "needs_description" });
    expect(mocks.updates).toEqual([]);
    expect(mocks.audits).toEqual([]);
    expect(mocks.tags).toEqual([]);
  });

  it("allows clearing it while the car is hidden", async () => {
    const res = await updateCar(null, description(""));
    expect(res).toMatchObject({ ok: true, id: CAR });
    expect(mocks.updates).toEqual([{ description: null }]);
  });

  it("saves a Vietnamese description on a published car", async () => {
    mocks.isPublished = true;
    const res = await updateCar(null, description("Xe đẹp", "Nice"));
    expect(res).toMatchObject({ ok: true });
    expect(mocks.updates).toEqual([
      { description: { vi: "Xe đẹp", en: "Nice" } },
    ]);
    // The public page shows the description: its cache entry is expired.
    expect(mocks.tags).toEqual([`car-id:${CAR}`, "car-misses", "lobby"]);
  });
});
