import { describe, expect, it } from "vitest";
import {
  brandSchema,
  i18nTextSchema,
  modelSchema,
  optionSchema,
  slugSchema,
} from "@/lib/validation/catalog";

describe("i18nTextSchema", () => {
  it("rejects an empty Vietnamese text", () => {
    expect(i18nTextSchema.safeParse({ vi: "" }).success).toBe(false);
    expect(i18nTextSchema.safeParse({ vi: "  ", en: "a" }).success).toBe(false);
  });

  it("accepts an empty English text", () => {
    expect(i18nTextSchema.safeParse({ vi: "a", en: "" }).success).toBe(true);
  });

  it("trims both languages", () => {
    expect(i18nTextSchema.parse({ vi: " a ", en: " b " })).toEqual({
      vi: "a",
      en: "b",
    });
  });

  it("limits each language to 5000 characters", () => {
    const ok = "x".repeat(5000);
    expect(i18nTextSchema.safeParse({ vi: ok, en: ok }).success).toBe(true);
    expect(i18nTextSchema.safeParse({ vi: ok + "x", en: "" }).success).toBe(
      false,
    );
    expect(i18nTextSchema.safeParse({ vi: "a", en: ok + "x" }).success).toBe(
      false,
    );
  });
});

describe("slugSchema", () => {
  it.each(["Ferrari 296", "-a", "a-", "a--b", "é", ""])("rejects %j", (v) => {
    expect(slugSchema.safeParse(v).success).toBe(false);
  });

  it.each(["ferrari-296-gtb", "a", "911"])("accepts %j", (v) => {
    expect(slugSchema.safeParse(v).success).toBe(true);
  });

  it("limits the length to 80", () => {
    expect(slugSchema.safeParse("a".repeat(80)).success).toBe(true);
    expect(slugSchema.safeParse("a".repeat(81)).success).toBe(false);
  });
});

describe("brandSchema", () => {
  const base = {
    name: "Ferrari",
    slug: "ferrari",
    country: "",
    description: null,
  };

  it("turns an empty country into null", () => {
    expect(brandSchema.parse(base).country).toBeNull();
  });

  it("turns a description with both languages empty into null", () => {
    expect(
      brandSchema.parse({ ...base, description: { vi: "", en: "" } })
        .description,
    ).toBeNull();
  });

  it("requires Vietnamese text when only English is given", () => {
    expect(
      brandSchema.safeParse({ ...base, description: { vi: "", en: "x" } })
        .success,
    ).toBe(false);
  });

  it("rejects an empty name", () => {
    expect(brandSchema.safeParse({ ...base, name: " " }).success).toBe(false);
  });
});

describe("modelSchema", () => {
  const base = {
    brandId: "00000000-0000-4000-8000-000000000001",
    name: "296 GTB",
    slug: "ferrari-296-gtb",
    bodyType: "coupe",
    description: null,
  };

  it("accepts a valid model", () => {
    expect(modelSchema.safeParse(base).success).toBe(true);
  });

  it("rejects an unknown body type and a bad brand id", () => {
    expect(modelSchema.safeParse({ ...base, bodyType: "van" }).success).toBe(
      false,
    );
    expect(modelSchema.safeParse({ ...base, brandId: "x" }).success).toBe(
      false,
    );
  });
});

describe("optionSchema", () => {
  const base = {
    type: "paint",
    name: { vi: "Đỏ", en: "Red" },
    priceDelta: 0,
    materialKey: "body_paint",
    valueHex: "#B3121B",
    isDefault: false,
  };

  it("accepts a valid option", () => {
    expect(optionSchema.safeParse(base).success).toBe(true);
  });

  it.each([
    ["wheel", "wheel_rim"],
    ["interior", "interior_main"],
  ])("accepts %s with %s", (type, materialKey) => {
    expect(optionSchema.safeParse({ ...base, type, materialKey }).success).toBe(
      true,
    );
  });

  it("rejects a material key that does not match the type", () => {
    const r = optionSchema.safeParse({
      ...base,
      type: "wheel",
      materialKey: "body_paint",
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(["materialKey"]);
  });

  it.each([-1, 1.5, Number.NaN])("rejects priceDelta %s", (priceDelta) => {
    expect(optionSchema.safeParse({ ...base, priceDelta }).success).toBe(false);
  });

  it.each(["red", "#FFF", "#GGGGGG", "B3121B"])("rejects valueHex %j", (v) => {
    expect(optionSchema.safeParse({ ...base, valueHex: v }).success).toBe(
      false,
    );
  });

  it("turns an empty valueHex into null", () => {
    expect(optionSchema.parse({ ...base, valueHex: "" }).valueHex).toBeNull();
  });
});
