import { describe, expect, it, vi } from "vitest";
import { pageOrEmpty } from "@/lib/catalog/pagination";

const ok = (data: string[], count: number) =>
  Promise.resolve({ data, count, error: null });
const failure = (code: string) =>
  Promise.resolve({
    data: null,
    count: null,
    error: { code, message: "boom" },
  });

describe("pageOrEmpty", () => {
  it("returns the page and its count", async () => {
    const count = vi.fn();
    expect(await pageOrEmpty(ok(["a", "b"], 42), count)).toEqual({
      items: ["a", "b"],
      total: 42,
    });
    expect(count).not.toHaveBeenCalled();
  });

  it("returns no items and the real total for a page past the end (PGRST103)", async () => {
    const count = vi.fn(() => Promise.resolve({ count: 7, error: null }));
    expect(await pageOrEmpty<string>(failure("PGRST103"), count)).toEqual({
      items: [],
      total: 7,
    });
    expect(count).toHaveBeenCalledOnce();
  });

  it("throws any other error", async () => {
    await expect(
      pageOrEmpty<string>(failure("42501"), vi.fn()),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("throws when the fallback count fails", async () => {
    const count = () =>
      Promise.resolve({ count: null, error: { message: "count failed" } });
    await expect(
      pageOrEmpty<string>(failure("PGRST103"), count),
    ).rejects.toMatchObject({ message: "count failed" });
  });
});
