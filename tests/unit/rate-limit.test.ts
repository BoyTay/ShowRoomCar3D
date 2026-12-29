import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, eq } = vi.hoisted(() => ({ rpc: vi.fn(), eq: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
}));
vi.mock("@/lib/env.server", () => ({
  serverEnv: () => ({ SUPABASE_SECRET_KEY: "test-only" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    rpc,
    from: () => ({ delete: () => ({ eq }) }),
  }),
}));

import { allow, allowLogin, allowMail, clearLogin } from "@/lib/rate-limit";

const keys = () => rpc.mock.calls.map(([, args]) => args.p_key as string);

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  eq.mockReset().mockResolvedValue({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("allow", () => {
  it("passes the database's answer on", async () => {
    expect(await allow("deposit", "u1")).toBe(true);
    rpc.mockResolvedValue({ data: false, error: null });
    expect(await allow("deposit", "u1")).toBe(false);
  });
  it("counts each account and each rule apart", async () => {
    await allow("deposit", "u1");
    await allow("deposit", "u2");
    await allow("booking", "u1");
    expect(new Set(keys()).size).toBe(3);
  });
  it("lets visitors on when the count fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await allow("deposit", "u1")).toBe(true);
    rpc.mockRejectedValue(new Error("offline"));
    expect(await allow("deposit", "u1")).toBe(true);
  });
});

describe("logging in", () => {
  it("is refused by either limit", async () => {
    for (const refused of ["login:", "loginAddress:"]) {
      rpc.mockImplementation(async (_name, { p_key }) => ({
        data: !p_key.startsWith(refused),
        error: null,
      }));
      expect(await allowLogin("a@b.vn")).toBe(false);
    }
  });
  it("keeps no email or address in the key", async () => {
    await allowLogin("a@b.vn");
    await allowMail("a@b.vn");
    expect(keys()).toHaveLength(4);
    for (const key of keys()) expect(key).toMatch(/^[a-zA-Z]+:[0-9a-f]{64}$/);
  });
  it("counts one email the same however it is typed, and clears that count", async () => {
    await allowLogin("A@b.vn");
    await clearLogin("a@B.vn");
    const key = keys().find((k) => k.startsWith("login:"));
    expect(eq).toHaveBeenCalledWith("key", key);
  });
});
