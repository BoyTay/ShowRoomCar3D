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

export type BrandInput = z.input<typeof brandSchema>;
export type ModelInput = z.input<typeof modelSchema>;
export type OptionInput = z.input<typeof optionSchema>;
