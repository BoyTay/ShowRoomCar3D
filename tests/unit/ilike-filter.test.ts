import { describe, expect, it } from "vitest";
import { ilikeAnyFilter } from "@/lib/admin/ilike-filter";

describe("ilikeAnyFilter", () => {
  it("builds a quoted or-filter over every column", () => {
    expect(ilikeAnyFilter(["email", "full_name"], "an")).toBe(
      'email.ilike."%an%",full_name.ilike."%an%"',
    );
  });

  it("escapes LIKE wildcards so they match literally", () => {
    expect(ilikeAnyFilter(["email"], "50%_off")).toBe(
      'email.ilike."%50\\\\%\\\\_off%"',
    );
  });

  it("keeps PostgREST separators inside the quotes harmless", () => {
    expect(ilikeAnyFilter(["email"], 'a,b.c)"d')).toBe(
      'email.ilike."%a,b.c)\\"d%"',
    );
  });

  it("returns null for a blank term", () => {
    expect(ilikeAnyFilter(["email"], "   ")).toBeNull();
  });
});
