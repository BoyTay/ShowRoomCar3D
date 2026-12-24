import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { paymentProvider } = await import("@/lib/payments");

describe("paymentProvider", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is closed without keys, even where no other secret is set", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("VNPAY_TMN_CODE", "");
    vi.stubEnv("VNPAY_HASH_SECRET", "");
    expect(paymentProvider()).toBeNull();
  });

  it("opens with both keys", () => {
    vi.stubEnv("VNPAY_TMN_CODE", "TEST0001");
    vi.stubEnv("VNPAY_HASH_SECRET", "secret");
    expect(paymentProvider()?.name).toBe("vnpay");
  });
});
