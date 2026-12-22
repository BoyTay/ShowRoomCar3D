import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";

const mocks = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  error: null as { message: string } | null,
  selects: [] as string[],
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
        select: (columns: string) => {
          mocks.selects.push(columns);
          return builder;
        },
        eq: (column: string, value: unknown) => {
          mocks.filters.push([column, value]);
          return builder;
        },
        then: (resolve: (v: unknown) => unknown) =>
          resolve(
            mocks.error
              ? { data: null, error: mocks.error }
              : { data: mocks.rows, error: null },
          ),
      };
      return builder;
    },
  })),
}));

import {
  getLobbyCars,
  toLobbyCar,
  tryLobbyCars,
  type LobbyRow,
} from "@/lib/catalog/lobby";

function row(over: Record<string, unknown> = {}): LobbyRow {
  return {
    id: "c1",
    slug: "ferrari-roma-2020",
    year: 2020,
    price: 12000000000,
    status: "available" as const,
    thumbnail_url: "cars/c1/cover/a.webp",
    glb_url: "cars/c1/model.glb",
    car_models: { name: "Roma", brands: { name: "Ferrari" } },
    car_specs: { horsepower: 620, accel_0_100: 3.4, top_speed_kmh: 320 },
    showroom_slots: { pos_x: 2, pos_y: 0, pos_z: -3, rot_y: 1.5, scale: 1.1 },
    ...over,
  } as LobbyRow;
}

beforeEach(() => {
  mocks.rows = [];
  mocks.error = null;
  mocks.selects.length = 0;
  mocks.filters.length = 0;
  mocks.tags.length = 0;
  mocks.lives.length = 0;
});

describe("toLobbyCar", () => {
  it("maps a full row, with absolute asset URLs and the slot's rot_y", () => {
    expect(toLobbyCar(row())).toEqual({
      id: "c1",
      slug: "ferrari-roma-2020",
      brandName: "Ferrari",
      modelName: "Roma",
      year: 2020,
      priceVnd: 12000000000,
      status: "available" as const,
      thumbnailUrl:
        "http://127.0.0.1:54321/storage/v1/object/public/car-media/cars/c1/cover/a.webp",
      glbUrl:
        "http://127.0.0.1:54321/storage/v1/object/public/car-models/cars/c1/model.glb",
      specs: { horsepower: 620, accel0100: 3.4, topSpeedKmh: 320 },
      slot: { x: 2, y: 0, z: -3, rotY: 1.5, scale: 1.1 },
    });
  });

  it("returns null for a car without a slot", () => {
    expect(toLobbyCar(row({ showroom_slots: null }))).toBeNull();
  });

  it("keeps a missing model file and thumbnail as null", () => {
    const car = toLobbyCar(row({ glb_url: null, thumbnail_url: null }));
    expect(car).toMatchObject({ glbUrl: null, thumbnailUrl: null });
  });

  it("falls back to null specs when the car has none", () => {
    expect(toLobbyCar(row({ car_specs: null }))?.specs).toEqual({
      horsepower: null,
      accel0100: null,
      topSpeedKmh: null,
    });
  });

  it("turns a price that arrives as a string into a number", () => {
    expect(toLobbyCar(row({ price: "12000000000" }))?.priceVnd).toBe(
      12000000000,
    );
  });
});

describe("getLobbyCars", () => {
  it("asks for published cars with an inner join on their slot", async () => {
    await getLobbyCars();
    expect(mocks.filters).toContainEqual(["is_published", true]);
    expect(mocks.selects[0]).toContain("showroom_slots!inner(");
    expect(mocks.selects[0]).toContain("car_specs(");
  });

  it("drops cars without a slot and sorts the rest by slot.x ascending", async () => {
    mocks.rows = [
      row({
        id: "b",
        showroom_slots: { pos_x: 5, pos_y: 0, pos_z: 0, rot_y: 0, scale: 1 },
      }),
      row({ id: "none", showroom_slots: null }),
      row({
        id: "a",
        showroom_slots: { pos_x: -4, pos_y: 0, pos_z: 0, rot_y: 0, scale: 1 },
      }),
    ];
    const cars = await getLobbyCars();
    expect(cars.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("tags the result as the lobby and keeps it for minutes", async () => {
    await getLobbyCars();
    expect(mocks.tags).toEqual(["lobby"]);
    expect(mocks.lives).toEqual(["minutes"]);
  });

  it("throws on a database error so a broken read is never cached as empty", async () => {
    mocks.error = { message: "boom" };
    await expect(getLobbyCars()).rejects.toThrow(/boom/);
  });
});

describe("tryLobbyCars", () => {
  it("returns the cars when the read works", async () => {
    mocks.rows = [row({ id: "a" })];
    expect((await tryLobbyCars())?.map((c) => c.id)).toEqual(["a"]);
  });

  it("returns null, not an empty lobby, when the database fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.error = { message: "boom" };
    expect(await tryLobbyCars()).toBeNull();
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
