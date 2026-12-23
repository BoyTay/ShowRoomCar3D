import { beforeEach, describe, expect, it, vi } from "vitest";

const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000b1";
const C = "00000000-0000-4000-8000-0000000000c1";

const mocks = vi.hoisted(() => ({
  isStaff: true,
  slots: [] as { car_id: string; spot: string | null }[],
  writes: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn(), updateTag: vi.fn() }));
vi.mock("@/lib/auth/require-staff", () => {
  class ForbiddenError extends Error {}
  return {
    ForbiddenError,
    requireStaff: vi.fn(async () => {
      if (!mocks.isStaff) throw new ForbiddenError();
      return { id: A, role: "staff" };
    }),
  };
});
vi.mock("@/lib/audit", () => ({ writeAudit: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: vi.fn(() => ({})),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async (name: string, args: unknown) => {
      mocks.writes.push([name, args]);
      return { error: null };
    },
    from: () => {
      const builder = {
        select: () => builder,
        or: () => builder,
        eq: () => builder,
        update: (row: unknown) => {
          mocks.writes.push(["update", row]);
          return builder;
        },
        then: (resolve: (v: unknown) => unknown) =>
          resolve({ data: mocks.slots, error: null }),
      };
      return builder;
    },
  })),
}));

import { placeInHall } from "@/app/[locale]/admin/hall/actions";

beforeEach(() => {
  mocks.isStaff = true;
  mocks.slots = [
    { car_id: A, spot: "T1" },
    { car_id: B, spot: "T4" },
  ];
  mocks.writes.length = 0;
});

describe("placeInHall", () => {
  it("refuses anyone who is not staff", async () => {
    mocks.isStaff = false;
    expect(await placeInHall({ spot: "T1", carId: null, was: A })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(mocks.writes).toEqual([]);
  });

  it("changes nothing when another car stands there by now", async () => {
    expect(await placeInHall({ spot: "T4", carId: A, was: C })).toEqual({
      ok: false,
      error: "spot_changed",
    });
    expect(mocks.writes).toEqual([]);
  });

  it("lets two placed cars trade", async () => {
    expect(await placeInHall({ spot: "T4", carId: A, was: B })).toMatchObject({
      ok: true,
    });
    expect(mocks.writes).toEqual([
      ["place_car", { p_car_id: A, p_spot: "T4" }],
    ]);
  });

  it("gives a car without a place that of the one standing there", async () => {
    mocks.slots = [{ car_id: B, spot: "T4" }];
    expect(await placeInHall({ spot: "T4", carId: C, was: B })).toMatchObject({
      ok: true,
    });
    expect(mocks.writes).toEqual([["update", { car_id: C }]]);
  });

  it("empties a place", async () => {
    expect(
      await placeInHall({ spot: "T1", carId: null, was: A }),
    ).toMatchObject({ ok: true });
    expect(mocks.writes).toEqual([["place_car", { p_car_id: A }]]);
  });
});
