import { describe, expect, it } from "vitest";
import {
  brandSchema,
  carSchema,
  i18nTextSchema,
  licenseSchema,
  MODEL_LICENSES,
  modelSchema,
  optionSchema,
  slotSchema,
  slugSchema,
  specsSchema,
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

describe("carSchema", () => {
  const base = {
    modelId: "00000000-0000-4000-8000-000000000001",
    slug: "ferrari-296-gtb-2024",
    vin: "ZFF99ABC0R0123456",
    year: 2024,
    price: 21_500_000_000,
    condition: "new",
    fuelType: "hybrid",
    mileageKm: 0,
    description: null,
  };

  it("accepts a valid car", () => {
    expect(carSchema.safeParse(base).success).toBe(true);
  });

  it("turns an empty VIN into null", () => {
    expect(carSchema.parse({ ...base, vin: "" }).vin).toBeNull();
  });

  it.each([0, -1, 1.5, Number.NaN, 10 ** 13 + 1])(
    "rejects price %s",
    (price) => {
      expect(carSchema.safeParse({ ...base, price }).success).toBe(false);
    },
  );

  it.each([1, 10 ** 13])("accepts price %s", (price) => {
    expect(carSchema.safeParse({ ...base, price }).success).toBe(true);
  });

  it.each([1949, 2101, 2024.5])("rejects year %s", (year) => {
    expect(carSchema.safeParse({ ...base, year }).success).toBe(false);
  });

  it.each([1950, 2100])("accepts year %s", (year) => {
    expect(carSchema.safeParse({ ...base, year }).success).toBe(true);
  });

  it.each([
    "ZFF99ABC0R012345I", // I is not allowed in a VIN
    "ZFF99ABC0R012345O",
    "ZFF99ABC0R012345Q",
    "ZFF99ABC0R01234", // too short
    "ZFF99ABC0R01234567", // too long
    "zff99abc0r0123456", // lower case
  ])("rejects VIN %j", (vin) => {
    expect(carSchema.safeParse({ ...base, vin }).success).toBe(false);
  });

  it.each([-1, 1.5, Number.NaN])("rejects mileageKm %s", (mileageKm) => {
    expect(carSchema.safeParse({ ...base, mileageKm }).success).toBe(false);
  });

  it("rejects an unknown condition or fuel type", () => {
    expect(carSchema.safeParse({ ...base, condition: "broken" }).success).toBe(
      false,
    );
    expect(carSchema.safeParse({ ...base, fuelType: "steam" }).success).toBe(
      false,
    );
  });

  it("requires Vietnamese text when a description is given", () => {
    expect(
      carSchema.safeParse({ ...base, description: { vi: "", en: "x" } })
        .success,
    ).toBe(false);
  });
});

describe("specsSchema", () => {
  const base = {
    horsepower: 830,
    torqueNm: 740,
    topSpeedKmh: 330,
    accel0100: 2.9,
    transmission: "8-speed DCT",
  };

  it("accepts valid specs and blank ones", () => {
    expect(specsSchema.safeParse(base).success).toBe(true);
    expect(
      specsSchema.parse({
        horsepower: null,
        torqueNm: null,
        topSpeedKmh: null,
        accel0100: null,
        transmission: "",
      }),
    ).toEqual({
      horsepower: null,
      torqueNm: null,
      topSpeedKmh: null,
      accel0100: null,
      transmission: null,
    });
  });

  it.each([0, -5, 1.5])("rejects horsepower %s", (horsepower) => {
    expect(specsSchema.safeParse({ ...base, horsepower }).success).toBe(false);
  });

  it.each([0, 0.09, 100, 99.995, 2.999])(
    "rejects accel0100 %s",
    (accel0100) => {
      expect(specsSchema.safeParse({ ...base, accel0100 }).success).toBe(false);
    },
  );

  it.each([0.1, 99.99])("accepts accel0100 %s", (accel0100) => {
    expect(specsSchema.safeParse({ ...base, accel0100 }).success).toBe(true);
  });
});

describe("slotSchema", () => {
  const base = { posX: 0, posY: 0, posZ: 0, rotY: 0, scale: 1 };

  it("accepts a valid slot and the limits", () => {
    expect(slotSchema.safeParse(base).success).toBe(true);
    expect(
      slotSchema.safeParse({
        posX: -1000,
        posY: 1000,
        posZ: 1000,
        rotY: 2 * Math.PI,
        scale: 100,
      }).success,
    ).toBe(true);
  });

  it.each([0, -1, 100.1, Number.NaN, Infinity])("rejects scale %s", (scale) => {
    expect(slotSchema.safeParse({ ...base, scale }).success).toBe(false);
  });

  it.each([Infinity, -Infinity, Number.NaN, 1000.5, -1001])(
    "rejects posX %s",
    (posX) => {
      expect(slotSchema.safeParse({ ...base, posX }).success).toBe(false);
    },
  );

  it.each([2 * Math.PI + 0.001, -7, Infinity])("rejects rotY %s", (rotY) => {
    expect(slotSchema.safeParse({ ...base, rotY }).success).toBe(false);
  });
});

describe("licenseSchema", () => {
  const base = {
    modelLicense: "CC-BY-4.0",
    modelAuthor: "Jane Doe",
    modelSourceUrl: "https://sketchfab.com/3d-models/example-123",
    modelDownloadedAt: "2026-12-01",
  };

  it("accepts every allowed licence", () => {
    for (const modelLicense of MODEL_LICENSES) {
      expect(licenseSchema.safeParse({ ...base, modelLicense }).success).toBe(
        true,
      );
    }
    expect(MODEL_LICENSES).toEqual([
      "CC0-1.0",
      "CC-BY-4.0",
      "Sketchfab-Standard",
      "Owned",
    ]);
  });

  it.each(["CC-BY-NC-4.0", "CC-BY-SA-4.0", "cc0-1.0", ""])(
    "rejects licence %j",
    (modelLicense) => {
      expect(licenseSchema.safeParse({ ...base, modelLicense }).success).toBe(
        false,
      );
    },
  );

  it.each([
    "http://sketchfab.com/3d-models/example-123",
    "javascript:alert(1)",
    "ftp://example.com/model",
    "not a url",
    "",
  ])("rejects source URL %j", (modelSourceUrl) => {
    expect(licenseSchema.safeParse({ ...base, modelSourceUrl }).success).toBe(
      false,
    );
  });

  it("requires an author of 1 to 200 characters", () => {
    expect(licenseSchema.safeParse({ ...base, modelAuthor: " " }).success).toBe(
      false,
    );
    expect(
      licenseSchema.safeParse({ ...base, modelAuthor: "a".repeat(201) })
        .success,
    ).toBe(false);
    expect(
      licenseSchema.safeParse({ ...base, modelAuthor: "a".repeat(200) })
        .success,
    ).toBe(true);
  });

  it.each(["", "2026-13-01", "01/12/2026", "2026-12-01T00:00:00Z"])(
    "rejects download date %j",
    (modelDownloadedAt) => {
      expect(
        licenseSchema.safeParse({ ...base, modelDownloadedAt }).success,
      ).toBe(false);
    },
  );
});
