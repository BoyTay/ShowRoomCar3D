import { z } from "zod";
import { Constants } from "@/types/database";

const TEXT_MAX = 5000;
const text = z.string().trim().max(TEXT_MAX);

/** Bilingual text: Vietnamese is required, English may be empty (the UI then falls back to Vietnamese). */
export const i18nTextSchema = z.object({ vi: text.min(1), en: text });

/** Optional bilingual text: both languages empty (or missing) means no text at all. */
export const optionalI18nTextSchema = z
  .object({ vi: text, en: text })
  .nullish()
  .transform((v) => (v && (v.vi !== "" || v.en !== "") ? v : null))
  .pipe(i18nTextSchema.nullable());

export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const name = z.string().trim().min(1).max(100);
const emptyToNull = (v: string) => (v === "" ? null : v);

export const brandSchema = z.object({
  name,
  slug: slugSchema,
  country: z.string().trim().max(60).transform(emptyToNull),
  description: optionalI18nTextSchema,
});

export const modelSchema = z.object({
  brandId: z.uuid(),
  name,
  slug: slugSchema,
  bodyType: z.enum(Constants.public.Enums.body_type),
  description: optionalI18nTextSchema,
});

export const OPTION_TYPES = Constants.public.Enums.option_type;

/** The GLB material each option type recolours (SRS 8.3). */
export const MATERIAL_KEY_BY_TYPE = {
  paint: "body_paint",
  wheel: "wheel_rim",
  interior: "interior_main",
} as const satisfies Record<(typeof OPTION_TYPES)[number], string>;

export const optionSchema = z
  .object({
    type: z.enum(OPTION_TYPES),
    name: i18nTextSchema,
    priceDelta: z.number().int().min(0),
    materialKey: z.enum(["body_paint", "wheel_rim", "interior_main"]),
    valueHex: z
      .string()
      .trim()
      .refine((v) => v === "" || /^#[0-9A-Fa-f]{6}$/.test(v))
      .transform(emptyToNull),
    isDefault: z.boolean(),
  })
  .refine((v) => v.materialKey === MATERIAL_KEY_BY_TYPE[v.type], {
    path: ["materialKey"],
  });

/** Licences a published 3D model may carry; mirrors the cars_model_license_allowed check and docs/runbooks/content-licensing.md. */
export const MODEL_LICENSES = [
  "CC0-1.0",
  "CC-BY-4.0",
  "Sketchfab-Standard",
  "Owned",
] as const;

const INT_MAX = 2_147_483_647;

export const carSchema = z.object({
  modelId: z.uuid(),
  slug: slugSchema,
  vin: z
    .string()
    .trim()
    .regex(/^([A-HJ-NPR-Z0-9]{17})?$/)
    .transform(emptyToNull),
  year: z.number().int().min(1950).max(2100),
  price: z
    .number()
    .int()
    .min(1)
    .max(10 ** 13),
  condition: z.enum(Constants.public.Enums.car_condition),
  fuelType: z.enum(Constants.public.Enums.fuel_type),
  mileageKm: z.number().int().min(0).max(INT_MAX),
  description: optionalI18nTextSchema,
});

/** The "general information" section of a car: everything except the description. */
export const carDetailsSchema = carSchema.omit({ description: true });

/** The "description" section of a car. */
export const carDescriptionSchema = carSchema.pick({ description: true });

const optionalPositiveInt = z.number().int().min(1).max(INT_MAX).nullable();

export const specsSchema = z.object({
  horsepower: optionalPositiveInt,
  torqueNm: optionalPositiveInt,
  topSpeedKmh: optionalPositiveInt,
  accel0100: z.number().min(0.1).max(99.99).multipleOf(0.01).nullable(),
  transmission: z.string().trim().max(100).transform(emptyToNull),
});

const coordinate = z.number().min(-1000).max(1000);

export const slotSchema = z.object({
  posX: coordinate,
  posY: coordinate,
  posZ: coordinate,
  rotY: z
    .number()
    .min(-2 * Math.PI)
    .max(2 * Math.PI),
  scale: z.number().gt(0).max(100),
});

export const licenseSchema = z.object({
  modelLicense: z.enum(MODEL_LICENSES),
  modelAuthor: z.string().trim().min(1).max(200),
  modelSourceUrl: z.url({ protocol: /^https$/ }).max(2000),
  modelDownloadedAt: z.iso.date(),
});

export type BrandInput = z.input<typeof brandSchema>;
export type ModelInput = z.input<typeof modelSchema>;
export type OptionInput = z.input<typeof optionSchema>;
export type CarInput = z.input<typeof carSchema>;
export type SpecsInput = z.input<typeof specsSchema>;
export type SlotInput = z.input<typeof slotSchema>;
export type LicenseInput = z.input<typeof licenseSchema>;
