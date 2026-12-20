import { describe, expect, it } from "vitest";
import { parseCarFilters, toSearchParams } from "@/lib/catalog/filters";

describe("parseCarFilters", () => {
  it("returns defaults for empty params", () => {
    expect(parseCarFilters({})).toEqual({
      brands: [],
      sort: "newest",
      page: 1,
    });
  });

  it("falls back to page 1 for invalid pages and caps at 1000", () => {
    expect(parseCarFilters({ page: "-1" }).page).toBe(1);
    expect(parseCarFilters({ page: "abc" }).page).toBe(1);
    expect(parseCarFilters({ page: "0" }).page).toBe(1);
    expect(parseCarFilters({ page: "3" }).page).toBe(3);
    expect(parseCarFilters({ page: "99999" }).page).toBe(1000);
  });

  it("accepts repeated brand params and a single brand", () => {
    expect(parseCarFilters({ brand: ["ferrari", "porsche"] }).brands).toEqual([
      "ferrari",
      "porsche",
    ]);
    expect(parseCarFilters({ brand: "ferrari" }).brands).toEqual(["ferrari"]);
  });

  it("drops invalid brand slugs individually", () => {
    expect(parseCarFilters({ brand: "Ferrari!" }).brands).toEqual([]);
    expect(
      parseCarFilters({ brand: ["ferrari", "bad slug", "aston-martin"] })
        .brands,
    ).toEqual(["ferrari", "aston-martin"]);
  });

  it("drops both prices when min > max", () => {
    const f = parseCarFilters({ min: "5", max: "1" });
    expect(f).not.toHaveProperty("min");
    expect(f).not.toHaveProperty("max");
  });

  it("keeps a valid price range", () => {
    const f = parseCarFilters({ min: "1000", max: "5000" });
    expect(f.min).toBe(1000);
    expect(f.max).toBe(5000);
  });

  it("falls back to newest for unknown sort", () => {
    expect(parseCarFilters({ sort: "drop" }).sort).toBe("newest");
    expect(parseCarFilters({ sort: "price_asc" }).sort).toBe("price_asc");
  });

  it("ignores invalid enum values", () => {
    const f = parseCarFilters({ body: "tank", fuel: "coal", condition: "meh" });
    expect(f).not.toHaveProperty("body");
    expect(f).not.toHaveProperty("fuel");
    expect(f).not.toHaveProperty("condition");
    const ok = parseCarFilters({
      body: "suv",
      fuel: "electric",
      condition: "new",
    });
    expect(ok.body).toBe("suv");
    expect(ok.fuel).toBe("electric");
    expect(ok.condition).toBe("new");
  });

  it("truncates q to 80 characters and drops blank q", () => {
    expect(parseCarFilters({ q: "a".repeat(200) }).q).toHaveLength(80);
    expect(parseCarFilters({ q: "   " })).not.toHaveProperty("q");
  });

  it("parses year bounds and ignores non-numeric values", () => {
    const f = parseCarFilters({ yearFrom: "2018", yearTo: "abc" });
    expect(f.yearFrom).toBe(2018);
    expect(f).not.toHaveProperty("yearTo");
  });

  it("uses the first value when a scalar param is repeated", () => {
    expect(parseCarFilters({ sort: ["year_desc", "price_asc"] }).sort).toBe(
      "year_desc",
    );
  });
});

describe("toSearchParams", () => {
  it("omits defaults and applies the patch", () => {
    expect(
      toSearchParams(parseCarFilters({ sort: "price_asc" }), { page: 2 }),
    ).toBe("sort=price_asc&page=2");
  });

  it("returns an empty string for default filters", () => {
    expect(toSearchParams(parseCarFilters({}))).toBe("");
  });

  it("emits keys in a fixed order with repeated brands", () => {
    const f = parseCarFilters({
      page: "2",
      sort: "year_asc",
      body: "suv",
      brand: ["ferrari", "porsche"],
      q: "gt 3",
      min: "10",
      max: "20",
    });
    expect(toSearchParams(f)).toBe(
      "q=gt+3&brand=ferrari&brand=porsche&min=10&max=20&body=suv&sort=year_asc&page=2",
    );
  });

  it("lets a patch clear a value with undefined", () => {
    const f = parseCarFilters({ body: "suv" });
    expect(toSearchParams(f, { body: undefined })).toBe("");
  });
});
