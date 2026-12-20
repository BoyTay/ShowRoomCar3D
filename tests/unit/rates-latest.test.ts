import { describe, expect, it } from "vitest";
import { isStale } from "@/lib/rates/latest";

describe("isStale", () => {
  const now = new Date("2026-12-20T00:00:01Z");

  it("is stale beyond 72 hours", () => {
    expect(isStale("2026-12-17T00:00:00Z", now)).toBe(true);
  });

  it("is stale when never fetched", () => {
    expect(isStale(null, now)).toBe(true);
  });

  it("is fresh at 71 hours", () => {
    expect(isStale("2026-12-17T01:00:01Z", now)).toBe(false);
  });

  it("treats an unparsable date as stale", () => {
    expect(isStale("not-a-date", now)).toBe(true);
  });

  it("honours a custom window", () => {
    expect(isStale("2026-12-19T00:00:00Z", now, 12)).toBe(true);
  });
});
