import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "a-very-long-cron-secret-value";
let queryResult: { data: unknown; error: unknown };

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env.server", () => ({
  serverEnv: () => ({ CRON_SECRET: SECRET, SUPABASE_SECRET_KEY: "unused" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    from: () => ({
      select: () => ({ limit: async () => queryResult }),
    }),
  }),
}));

const { POST } = await import("@/app/api/cron/keepalive/route");

const call = (headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/cron/keepalive", {
      method: "POST",
      headers,
    }),
  );

describe("POST /api/cron/keepalive", () => {
  beforeEach(() => {
    queryResult = { data: [{ key: "deposit_rate" }], error: null };
  });

  it("returns 401 without the cron secret", async () => {
    const res = await call();
    expect(res.status).toBe(401);
  });

  it("returns 200 with ok and a timestamp when the database answers", async () => {
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(new Date(body.at).toISOString()).toBe(body.at);
  });

  it("returns 503 when the database query fails", async () => {
    queryResult = { data: null, error: { message: "boom" } };
    const res = await call({ "x-cron-secret": SECRET });
    expect(res.status).toBe(503);
  });
});
