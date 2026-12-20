import { describe, expect, it } from "vitest";
import { CURRENCY_COOKIE, parseCurrency } from "@/lib/currency";

describe("parseCurrency", () => {
  it("defaults to VND when there is no cookie", () => {
    expect(parseCurrency(undefined)).toBe("VND");
  });

  it("accepts the supported display currencies", () => {
    expect(parseCurrency("VND")).toBe("VND");
    expect(parseCurrency("USD")).toBe("USD");
    expect(parseCurrency("EUR")).toBe("EUR");
  });

  it("is case-sensitive: a lower-case code falls back to VND", () => {
    expect(parseCurrency("usd")).toBe("VND");
  });

  it("falls back to VND for an unknown or empty value", () => {
    expect(parseCurrency("BTC")).toBe("VND");
    expect(parseCurrency("")).toBe("VND");
  });

  it("names the cookie `currency`", () => {
    expect(CURRENCY_COOKIE).toBe("currency");
  });
});
