import { describe, expect, it } from "vitest";
import {
  DISPLAY_CURRENCIES,
  FOREIGN_CURRENCIES,
  convertFromVnd,
  formatMoney,
  isForeignCurrency,
} from "@/lib/money";

describe("currency lists", () => {
  it("defines the foreign currencies once and derives the display list", () => {
    expect(FOREIGN_CURRENCIES).toEqual(["USD", "EUR"]);
    expect(DISPLAY_CURRENCIES).toEqual(["VND", "USD", "EUR"]);
  });

  it("recognises only foreign currency codes", () => {
    expect(isForeignCurrency("USD")).toBe(true);
    expect(isForeignCurrency("EUR")).toBe(true);
    expect(isForeignCurrency("VND")).toBe(false);
    expect(isForeignCurrency("JPY")).toBe(false);
    expect(isForeignCurrency(5)).toBe(false);
  });
});

describe("formatMoney", () => {
  it("formats VND in Vietnamese with grouping dots and the dong sign", () => {
    const out = formatMoney(21_500_000_000, "VND", "vi");
    expect(out).toContain("21.500.000.000");
    expect(out).toContain("₫");
  });

  it("formats converted USD to whole dollars in English", () => {
    expect(
      formatMoney(convertFromVnd(26_000_000, 1 / 26_000), "USD", "en"),
    ).toBe("$1,000");
  });

  it("rounds EUR to whole euros", () => {
    expect(formatMoney(1234.6, "EUR", "en")).toBe("€1,235");
  });
});

describe("convertFromVnd", () => {
  it("multiplies without rounding", () => {
    expect(convertFromVnd(100, 0.015)).toBeCloseTo(1.5, 10);
  });
});
