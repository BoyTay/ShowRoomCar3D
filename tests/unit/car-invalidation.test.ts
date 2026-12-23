import { beforeEach, describe, expect, it, vi } from "vitest";

const CAR = "00000000-0000-4000-8000-0000000000c1";
const MODEL = "00000000-0000-4000-8000-0000000000d1";
const STAFF = "00000000-0000-4000-8000-0000000000a1";
const EXPIRED = [`car-id:${CAR}`, "car-misses", "lobby"];

const mocks = vi.hoisted(() => ({
  isStaff: true,
  tags: [] as string[],
  updates: [] as unknown[],
  /** Row of the car as publishing reads it. */
  car: null as { thumbnail_url: string | null; description: unknown } | null,
  images: 1,
  /** Rows a car update returns; empty means the car does not exist. */
  updated: [{ id: "00000000-0000-4000-8000-0000000000c1" }] as { id: string }[],
  dbError: null as { code?: string; message: string } | null,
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
    requireStaff: vi.fn(async () => {
      if (!mocks.isStaff) throw new ForbiddenError();
      return { id: STAFF, role: "staff" };
    }),
  };
});
vi.mock("@/lib/audit", () => ({ writeAudit: vi.fn(async () => {}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: vi.fn(() => ({})),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async () => ({ data: null, error: mocks.dbError }),
    from: (table: string) => {
      let op = "select";
      const builder = {
        select: () => builder,
        update: (payload: unknown) => {
          op = "update";
          mocks.updates.push(payload);
          return builder;
        },
        upsert: () => {
          op = "upsert";
          return builder;
        },
        eq: () => builder,
        maybeSingle: async () => ({ data: mocks.car, error: null }),
        then: (resolve: (v: unknown) => unknown) => {
          if (mocks.dbError)
            return resolve({ data: null, error: mocks.dbError });
          if (table === "car_media")
            return resolve({ count: mocks.images, data: null, error: null });
          return resolve({
            data: op === "update" ? mocks.updated : null,
            error: null,
          });
        },
      };
      return builder;
    },
  })),
}));

import {
  saveModelLicense,
  saveSpot,
  saveSpecs,
  setCarPublished,
  updateCar,
} from "@/app/[locale]/admin/cars/actions";
import { writeAudit } from "@/lib/audit";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const general = (slug: string) =>
  form({
    id: CAR,
    part: "general",
    modelId: MODEL,
    slug,
    vin: "",
    year: "2020",
    price: "12000000000",
    condition: "used",
    fuelType: "petrol",
    mileageKm: "12000",
  });

const specs = form({
  carId: CAR,
  horsepower: "620",
  torqueNm: "",
  topSpeedKmh: "",
  accel0100: "",
  transmission: "8AT",
});

const license = form({
  carId: CAR,
  modelLicense: "CC0-1.0",
  modelAuthor: "Tác giả",
  modelSourceUrl: "https://example.com/m",
  modelDownloadedAt: "2026-12-01",
});

beforeEach(() => {
  mocks.isStaff = true;
  mocks.tags.length = 0;
  mocks.updates.length = 0;
  mocks.car = {
    thumbnail_url: "https://x/cover.webp",
    description: { vi: "Mô tả", en: "" },
  };
  mocks.images = 1;
  mocks.updated = [{ id: CAR }];
  mocks.dbError = null;
});

describe("setCarPublished expires the public page", () => {
  it("when a car is shown", async () => {
    const res = await setCarPublished({ carId: CAR, published: true });
    expect(res).toMatchObject({ ok: true });
    expect(mocks.updates).toEqual([{ is_published: true }]);
    expect(mocks.tags).toEqual(EXPIRED);
  });

  it("when a car is hidden, even one without a cover", async () => {
    mocks.car = { thumbnail_url: null, description: null };
    mocks.images = 0;
    const res = await setCarPublished({ carId: CAR, published: false });
    expect(res).toMatchObject({ ok: true });
    expect(mocks.updates).toEqual([{ is_published: false }]);
    expect(mocks.tags).toEqual(EXPIRED);
  });

  it.each([
    ["needs_cover", { thumbnail_url: null, description: { vi: "x", en: "" } }],
    ["needs_description", { thumbnail_url: "u", description: null }],
  ])("not when showing is refused (%s)", async (error, car) => {
    mocks.car = car;
    const res = await setCarPublished({ carId: CAR, published: true });
    expect(res).toMatchObject({ ok: false, error });
    expect(mocks.updates).toEqual([]);
    expect(mocks.tags).toEqual([]);
  });

  it("not for an unknown car, a database error or a non-staff caller", async () => {
    mocks.updated = [];
    expect(
      await setCarPublished({ carId: CAR, published: false }),
    ).toMatchObject({ ok: false, error: "not_found" });
    mocks.updated = [{ id: CAR }];
    mocks.dbError = { message: "boom" };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(
      await setCarPublished({ carId: CAR, published: false }),
    ).toMatchObject({ ok: false });
    mocks.dbError = null;
    mocks.isStaff = false;
    expect(await setCarPublished({ carId: CAR, published: false })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(mocks.tags).toEqual([]);
  });
});

describe("updateCar (general) expires the public page", () => {
  it("when a field changes", async () => {
    const res = await updateCar(null, general("ferrari-roma-2020"));
    expect(res).toMatchObject({ ok: true, id: CAR });
    expect(mocks.tags).toEqual(EXPIRED);
  });

  it("when the slug changes: by id, which the old slug's cache entry carries", async () => {
    const res = await updateCar(null, general("ferrari-roma-2021"));
    expect(res).toMatchObject({ ok: true });
    expect(mocks.updates).toEqual([
      expect.objectContaining({ slug: "ferrari-roma-2021" }),
    ]);
    // car-id:<id> reaches the old slug's entry; car-misses the new slug's miss.
    expect(mocks.tags).toEqual(EXPIRED);
  });

  it("not when the input is invalid or the car is unknown", async () => {
    expect(await updateCar(null, general("Not A Slug"))).toMatchObject({
      ok: false,
      error: "invalid",
    });
    mocks.updated = [];
    expect(await updateCar(null, general("ferrari-roma-2020"))).toMatchObject({
      ok: false,
      error: "not_found",
    });
    expect(mocks.tags).toEqual([]);
  });
});

describe("saveSpecs", () => {
  it("expires the public page on success only", async () => {
    expect(await saveSpecs(null, specs)).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual(EXPIRED);

    mocks.tags.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.dbError = { message: "boom" };
    expect(await saveSpecs(null, specs)).toMatchObject({ ok: false });
    expect(await saveSpecs(null, form({ carId: "nope" }))).toMatchObject({
      ok: false,
      error: "not_found",
    });
    expect(mocks.tags).toEqual([]);
  });
});

const slot = (carId: string) => form({ carId, spot: "T2" });

describe("saveSpot", () => {
  it("expires the car and the lobby on success only", async () => {
    expect(await saveSpot(null, slot(CAR))).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual(EXPIRED);

    mocks.tags.length = 0;
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.dbError = { message: "boom" };
    expect(await saveSpot(null, slot(CAR))).toMatchObject({ ok: false });
    expect(mocks.tags).toEqual([]);
  });
});

describe("saveSpot when the audit write fails", () => {
  it("still expires the car and the lobby, as the slot is already saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(writeAudit).mockRejectedValueOnce(new Error("audit down"));
    expect(await saveSpot(null, slot(CAR))).toMatchObject({ ok: false });
    expect(mocks.tags).toEqual(EXPIRED);
  });
});

describe("saveModelLicense", () => {
  it("expires the public page on success only", async () => {
    expect(await saveModelLicense(null, license)).toMatchObject({ ok: true });
    expect(mocks.tags).toEqual(EXPIRED);

    mocks.tags.length = 0;
    mocks.updated = [];
    expect(await saveModelLicense(null, license)).toMatchObject({
      ok: false,
      error: "not_found",
    });
    expect(
      await saveModelLicense(
        null,
        form({ ...Object.fromEntries(license), modelLicense: "GPL" } as Record<
          string,
          string
        >),
      ),
    ).toMatchObject({ ok: false, error: "invalid" });
    expect(mocks.tags).toEqual([]);
  });
});
