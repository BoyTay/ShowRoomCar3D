"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import {
  auditOrFailed,
  dbFailure,
  staffOrNull,
} from "@/lib/admin/catalog-action";
import {
  decimalField,
  failedFields,
  integerField,
  optionalDecimalField,
  optionalIntegerField,
  readFields,
  type SaveState,
  withValues,
} from "@/lib/admin/catalog-form";
import { invalidateCar } from "@/lib/catalog/cache";
import { toI18nText } from "@/lib/i18n-text";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  carDescriptionSchema,
  carDetailsSchema,
  carSchema,
  licenseSchema,
  slotSchema,
  specsSchema,
} from "@/lib/validation/catalog";
import type { TablesUpdate } from "@/types/database";

export type CarFormState = SaveState;

const CAR_FIELDS = [
  "id",
  "part",
  "modelId",
  "slug",
  "vin",
  "year",
  "price",
  "condition",
  "fuelType",
  "mileageKm",
  "descriptionVi",
  "descriptionEn",
] as const;

const SPECS_FIELDS = [
  "carId",
  "horsepower",
  "torqueNm",
  "topSpeedKmh",
  "accel0100",
  "transmission",
] as const;

const SLOT_FIELDS = ["carId", "posX", "posY", "posZ", "rotY", "scale"] as const;

const LICENSE_FIELDS = [
  "carId",
  "modelLicense",
  "modelAuthor",
  "modelSourceUrl",
  "modelDownloadedAt",
] as const;

/** Constraints that guard a model's licence (see the catalog_assets migration). */
const LICENSE_CONSTRAINT =
  /cars_model_license_allowed|cars_glb_needs_attribution/;

/**
 * dbFailure plus the car-specific errors: a taken VIN (23505 on cars_vin_key)
 * and a rejected licence (23514 from the licence constraints).
 */
function carFailure(
  action: string,
  error: { code?: string; message: string },
): SaveState {
  if (error.code === "23505" && error.message.includes("cars_vin_key"))
    return { ok: false, error: "duplicate_vin" };
  if (error.code === "23514" && LICENSE_CONSTRAINT.test(error.message))
    return { ok: false, error: "license_required" };
  return dbFailure(action, error);
}

function invalid(error: z.ZodError, values: Record<string, string>): SaveState {
  return withValues(
    { ok: false, error: "invalid", fields: failedFields(error) },
    values,
  );
}

/** The general-information fields as the schema expects them (numbers parsed). */
function generalInput(values: Record<(typeof CAR_FIELDS)[number], string>) {
  return {
    modelId: values.modelId,
    slug: values.slug,
    vin: values.vin,
    year: integerField(values.year),
    price: integerField(values.price),
    condition: values.condition,
    fuelType: values.fuelType,
    mileageKm: integerField(values.mileageKm),
  };
}

function generalRow(data: z.output<typeof carDetailsSchema>) {
  return {
    model_id: data.modelId,
    slug: data.slug,
    vin: data.vin,
    year: data.year,
    price: data.price,
    condition: data.condition,
    fuel_type: data.fuelType,
    mileage_km: data.mileageKm,
  };
}

/**
 * Creates a car, hidden until it is published, and sends the user on to its
 * page. Staff only.
 */
export async function createCar(
  _prev: CarFormState,
  formData: FormData,
): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, CAR_FIELDS);
  const parsed = carSchema.safeParse({
    ...generalInput(values),
    description: { vi: values.descriptionVi, en: values.descriptionEn },
  });
  if (!parsed.success) return invalid(parsed.error, values);
  const { description, ...general } = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("cars")
    .insert({ ...generalRow(general), description })
    .select("id")
    .single();
  if (error) return withValues(carFailure("createCar", error), values);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.create",
    entity: "cars",
    entityId: data.id,
    details: { slug: general.slug, modelId: general.modelId },
  });
  if (audit) return audit;

  return redirect({
    href: `/admin/cars/${data.id}`,
    locale: await getLocale(),
  });
}

/**
 * Updates one section of a car: `part` is "general" (everything except the
 * description) or "description". Staff only.
 */
export async function updateCar(
  _prev: CarFormState,
  formData: FormData,
): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, CAR_FIELDS);
  const id = z.uuid().safeParse(values.id);
  if (
    !id.success ||
    (values.part !== "general" && values.part !== "description")
  )
    return withValues({ ok: false, error: "not_found" }, values);

  let row: TablesUpdate<"cars">;
  let details: { part: string; slug?: string };
  if (values.part === "general") {
    const parsed = carDetailsSchema.safeParse(generalInput(values));
    if (!parsed.success) return invalid(parsed.error, values);
    row = generalRow(parsed.data);
    details = { part: "general", slug: parsed.data.slug };
  } else {
    const parsed = carDescriptionSchema.safeParse({
      description: { vi: values.descriptionVi, en: values.descriptionEn },
    });
    if (!parsed.success) return invalid(parsed.error, values);
    row = { description: parsed.data.description };
    details = { part: "description" };
  }

  const supabase = await createServerSupabase();
  if (values.part === "description" && !row.description) {
    // The publish rule (a Vietnamese description) must keep holding after publishing.
    const { data: car, error: loadError } = await supabase
      .from("cars")
      .select("is_published")
      .eq("id", id.data)
      .maybeSingle();
    if (loadError)
      return withValues(carFailure("updateCar", loadError), values);
    if (car?.is_published)
      return withValues({ ok: false, error: "needs_description" }, values);
  }
  const { data, error } = await supabase
    .from("cars")
    .update(row)
    .eq("id", id.data)
    .select("id");
  if (error) return withValues(carFailure("updateCar", error), values);
  if (!data.length)
    return withValues({ ok: false, error: "not_found" }, values);

  invalidateCar(id.data);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.update",
    entity: "cars",
    entityId: id.data,
    details,
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: id.data };
}

/** Creates or replaces the specification of a car. Staff only. */
export async function saveSpecs(
  _prev: CarFormState,
  formData: FormData,
): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, SPECS_FIELDS);
  const carId = z.uuid().safeParse(values.carId);
  if (!carId.success)
    return withValues({ ok: false, error: "not_found" }, values);

  const parsed = specsSchema.safeParse({
    horsepower: optionalIntegerField(values.horsepower),
    torqueNm: optionalIntegerField(values.torqueNm),
    topSpeedKmh: optionalIntegerField(values.topSpeedKmh),
    accel0100: optionalDecimalField(values.accel0100),
    transmission: values.transmission,
  });
  if (!parsed.success) return invalid(parsed.error, values);
  const specs = parsed.data;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("car_specs").upsert(
    {
      car_id: carId.data,
      horsepower: specs.horsepower,
      torque_nm: specs.torqueNm,
      top_speed_kmh: specs.topSpeedKmh,
      accel_0_100: specs.accel0100,
      transmission: specs.transmission,
    },
    { onConflict: "car_id" },
  );
  if (error) return withValues(carFailure("saveSpecs", error), values);

  invalidateCar(carId.data);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.specs",
    entity: "car_specs",
    entityId: carId.data,
    details: specs,
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: carId.data };
}

/** Creates or replaces where a car stands in the 3D showroom. Staff only. */
export async function saveSlot(
  _prev: CarFormState,
  formData: FormData,
): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, SLOT_FIELDS);
  const carId = z.uuid().safeParse(values.carId);
  if (!carId.success)
    return withValues({ ok: false, error: "not_found" }, values);

  const parsed = slotSchema.safeParse({
    posX: decimalField(values.posX),
    posY: decimalField(values.posY),
    posZ: decimalField(values.posZ),
    rotY: decimalField(values.rotY),
    scale: decimalField(values.scale),
  });
  if (!parsed.success) return invalid(parsed.error, values);
  const slot = parsed.data;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("showroom_slots").upsert(
    {
      car_id: carId.data,
      pos_x: slot.posX,
      pos_y: slot.posY,
      pos_z: slot.posZ,
      rot_y: slot.rotY,
      scale: slot.scale,
    },
    { onConflict: "car_id" },
  );
  if (error) return withValues(carFailure("saveSlot", error), values);

  invalidateCar(carId.data);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.slot",
    entity: "showroom_slots",
    entityId: carId.data,
    details: slot,
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: carId.data };
}

/** Records the licence and credit of a car's 3D model. Staff only. */
export async function saveModelLicense(
  _prev: CarFormState,
  formData: FormData,
): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, LICENSE_FIELDS);
  const carId = z.uuid().safeParse(values.carId);
  if (!carId.success)
    return withValues({ ok: false, error: "not_found" }, values);

  const parsed = licenseSchema.safeParse({
    modelLicense: values.modelLicense,
    modelAuthor: values.modelAuthor,
    modelSourceUrl: values.modelSourceUrl.trim(),
    modelDownloadedAt: values.modelDownloadedAt,
  });
  if (!parsed.success) return invalid(parsed.error, values);
  const license = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("cars")
    .update({
      model_license: license.modelLicense,
      model_author: license.modelAuthor,
      model_source_url: license.modelSourceUrl,
      model_downloaded_at: license.modelDownloadedAt,
    })
    .eq("id", carId.data)
    .select("id");
  if (error) return withValues(carFailure("saveModelLicense", error), values);
  if (!data.length)
    return withValues({ ok: false, error: "not_found" }, values);

  invalidateCar(carId.data);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "car.license",
    entity: "cars",
    entityId: carId.data,
    details: { license: license.modelLicense, author: license.modelAuthor },
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: carId.data };
}

const publishInput = z.object({ carId: z.uuid(), published: z.boolean() });

/**
 * Shows or hides a car. Showing needs a cover image (thumbnail and at least one
 * image) and a Vietnamese description; checked here, not only in the UI. Hiding
 * is always allowed. There is no action that deletes a car. Staff only.
 */
export async function setCarPublished(input: {
  carId: string;
  published: boolean;
}): Promise<CarFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const parsed = publishInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "not_found" };
  const { carId, published } = parsed.data;

  const supabase = await createServerSupabase();
  if (published) {
    const [car, images] = await Promise.all([
      supabase
        .from("cars")
        .select("thumbnail_url, description")
        .eq("id", carId)
        .maybeSingle(),
      supabase
        .from("car_media")
        .select("id", { count: "exact", head: true })
        .eq("car_id", carId)
        .eq("type", "image"),
    ]);
    if (car.error) return dbFailure("setCarPublished", car.error);
    if (images.error) return dbFailure("setCarPublished", images.error);
    if (!car.data) return { ok: false, error: "not_found" };

    if (!car.data.thumbnail_url || !images.count)
      return { ok: false, error: "needs_cover" };
    if (!toI18nText(car.data.description)?.vi.trim())
      return { ok: false, error: "needs_description" };
  }

  const { data, error } = await supabase
    .from("cars")
    .update({ is_published: published })
    .eq("id", carId)
    .select("id");
  if (error) return carFailure("setCarPublished", error);
  if (!data.length) return { ok: false, error: "not_found" };

  invalidateCar(carId);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: published ? "car.publish" : "car.unpublish",
    entity: "cars",
    entityId: carId,
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: carId };
}
