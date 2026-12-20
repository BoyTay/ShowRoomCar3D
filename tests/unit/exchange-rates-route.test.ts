import { beforeEach, describe, expect, it, vi } from "vitest";
import { RateSourceError } from "@/lib/rates/source";

const SECRET = "a-very-long-cron-secret-value";

let settingResult: { data: unknown; error: unknown };
let insertResult: { error: unknown };
const insert = vi.fn();
const fetchRates = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env.server", () => ({
  serverEnv: () => ({ CRON_SECRET: SECRET, SUPABASE_SECRET_KEY: "unused" }),
}));
vi.mock("@/lib/rates/open-er-api", () => ({
  openErApiSource: () => ({ name: "open.er-api.com", fetchRates }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    from: (table: string) =>
      table === "app_settings"
        ? {
            select: () => ({
              eq: () => ({ maybeSingle: async () => settingResult }),
            }),
          }
        : {
            insert: async (rows: unknown) => {
              insert(rows);
              return insertResult;
            },
          },
  }),
}));

const { POST } = await import("@/app/api/cron/exchange-rates/route");

const call = (headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/cron/exchange-rates", {
      method: "POST",
      headers,
    }),
  );

describe("POST /api/cron/exchange-rates", () => {
  beforeEach(() => {
    insert.mockReset();
    fetchRates.mockReset();
    settingResult = { data: { value: ["USD", "EUR"] }, error: null };
    insertResult = { error: null };
    fetchRates.mockImplementation(async (currencies: string[]) =>
      currencies.map((currency) => ({
        currency,
        ratePerVnd: currency === "USD" ? 0.000038 : 0.000033,
      })),
    );
  });

  it("returns 401 without the cron secret and never calls the source", async () => {
    const res = await call();
    expect(res.status).toBe(401);
    expect(fetchRates).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns 401 for a wrong secret", async () => {
    const res = await call({
      "x-cron-secret": "wrong-secret-of-some-length!!",
    });
    expect(res.status).toBe(401);
    expect(fetchRates).not.toHaveBeenCalled();
  });

  it("returns 502 and inserts nothing when the source fails", async () => {
    fetchRates.mockRejectedValue(new RateSourceError("down"));
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(502);
    expect((await res.json()).ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("inserts one row per display currency and returns 200", async () => {
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      inserted: 2,
      source: "open.er-api.com",
    });
    expect(fetchRates).toHaveBeenCalledWith(["USD", "EUR"]);
    const rows = insert.mock.calls[0]![0] as Record<string, unknown>[];
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.currency)).toEqual(["USD", "EUR"]);
    expect(rows.map((r) => r.rate_per_vnd)).toEqual([0.000038, 0.000033]);
    for (const row of rows) {
      expect(row.source).toBe("open.er-api.com");
      expect(new Date(row.fetched_at as string).toISOString()).toBe(
        row.fetched_at,
      );
    }
  });

  it("ignores unknown currencies in the setting", async () => {
    settingResult = { data: { value: ["EUR", "JPY", 5] }, error: null };
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(200);
    expect(fetchRates).toHaveBeenCalledWith(["EUR"]);
    expect(insert.mock.calls[0]![0]).toHaveLength(1);
  });

  it.each([
    ["missing", { data: null, error: null }],
    ["not an array", { data: { value: "USD" }, error: null }],
    ["only unknown", { data: { value: ["JPY"] }, error: null }],
    ["query error", { data: null, error: { message: "boom" } }],
  ])("falls back to USD and EUR when the setting is %s", async (_n, result) => {
    settingResult = result;
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(200);
    expect(fetchRates).toHaveBeenCalledWith(["USD", "EUR"]);
  });

  it("returns 503 when the insert fails", async () => {
    insertResult = { error: { message: "boom" } };
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(503);
    expect((await res.json()).ok).toBe(false);
  });
});
