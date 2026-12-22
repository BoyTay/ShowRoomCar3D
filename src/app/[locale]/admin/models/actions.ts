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
  failedFields,
  integerField,
  readFields,
  type SaveState,
  withValues,
} from "@/lib/admin/catalog-form";
import { invalidateCatalog } from "@/lib/catalog/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { modelSchema, optionSchema } from "@/lib/validation/catalog";

export type CatalogFormState = SaveState;

const MODEL_FIELDS = [
  "id",
  "brandId",
  "name",
  "slug",
  "bodyType",
  "descriptionVi",
  "descriptionEn",
] as const;

const OPTION_FIELDS = [
  "id",
  "modelId",
  "type",
  "nameVi",
  "nameEn",
  "priceDelta",
  "materialKey",
  "valueHex",
  "isDefault",
] as const;

/** Empty means "create"; otherwise a valid uuid. null: the id is malformed. */
function optionalId(value: string): string | null | undefined {
  if (value === "") return undefined;
  const parsed = z.uuid().safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Creates (no `id`) or updates a car model. A new model sends the user on to its
 * page, where options can be added. Staff only.
 */
export async function saveModel(
  _prev: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, MODEL_FIELDS);
  const id = optionalId(values.id);
  if (id === null) return withValues({ ok: false, error: "not_found" }, values);

  const parsed = modelSchema.safeParse({
    brandId: values.brandId,
    name: values.name,
    slug: values.slug,
    bodyType: values.bodyType,
    description: { vi: values.descriptionVi, en: values.descriptionEn },
  });
  if (!parsed.success) {
    return withValues(
      { ok: false, error: "invalid", fields: failedFields(parsed.error) },
      values,
    );
  }
  const { brandId, bodyType, ...rest } = parsed.data;
  const row = { ...rest, brand_id: brandId, body_type: bodyType };

  const supabase = await createServerSupabase();
  let savedId: string;
  if (id === undefined) {
    const { data, error } = await supabase
      .from("car_models")
      .insert(row)
      .select("id")
      .single();
    if (error) return withValues(dbFailure("saveModel", error), values);
    savedId = data.id;
  } else {
    const { data, error } = await supabase
      .from("car_models")
      .update(row)
      .eq("id", id)
      .select("id");
    if (error) return withValues(dbFailure("saveModel", error), values);
    if (!data.length)
      return withValues({ ok: false, error: "not_found" }, values);
    savedId = id;
  }

  // A model edited shows on every public car page of that model.
  if (id !== undefined) invalidateCatalog();

  const audit = await auditOrFailed({
    actorId: user.id,
    action: id === undefined ? "model.create" : "model.update",
    entity: "car_models",
    entityId: savedId,
    details: { name: row.name, slug: row.slug, brandId },
  });
  if (audit) return audit;

  if (id === undefined) {
    return redirect({
      href: `/admin/models/${savedId}`,
      locale: await getLocale(),
    });
  }
  refresh();
  return { ok: true, id: savedId };
}

/**
 * Creates (no `id`) or updates a configuration option of a model. Making it the
 * default clears the model's previous default of the same type in the same
 * transaction (save_config_option). Staff only.
 */
export async function saveOption(
  _prev: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, OPTION_FIELDS);
  const id = optionalId(values.id);
  const modelId = z.uuid().safeParse(values.modelId);
  if (id === null || !modelId.success)
    return withValues({ ok: false, error: "not_found" }, values);

  const parsed = optionSchema.safeParse({
    type: values.type,
    name: { vi: values.nameVi, en: values.nameEn },
    priceDelta: integerField(values.priceDelta),
    materialKey: values.materialKey,
    valueHex: values.valueHex,
    isDefault: values.isDefault === "on",
  });
  if (!parsed.success) {
    return withValues(
      { ok: false, error: "invalid", fields: failedFields(parsed.error) },
      values,
    );
  }
  const option = parsed.data;

  const supabase = await createServerSupabase();
  const { data: savedId, error } = await supabase.rpc("save_config_option", {
    p_id: id,
    p_model_id: modelId.data,
    p_type: option.type,
    p_name: option.name,
    p_price_delta: option.priceDelta,
    p_material_key: option.materialKey,
    p_value_hex: option.valueHex ?? undefined,
    p_is_default: option.isDefault,
  });
  if (error) return withValues(dbFailure("saveOption", error), values);

  const audit = await auditOrFailed({
    actorId: user.id,
    action: id === undefined ? "option.create" : "option.update",
    entity: "config_options",
    entityId: savedId,
    details: {
      modelId: modelId.data,
      type: option.type,
      priceDelta: option.priceDelta,
      isDefault: option.isDefault,
    },
  });
  if (audit) return audit;

  invalidateCatalog();
  refresh();
  return { ok: true, id: savedId };
}

/** Deletes a configuration option. Staff only. */
export async function deleteOption(
  _prev: CatalogFormState,
  formData: FormData,
): Promise<CatalogFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const id = z.uuid().safeParse(String(formData.get("id") ?? ""));
  if (!id.success) return { ok: false, error: "not_found" };

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("config_options")
    .delete()
    .eq("id", id.data)
    .select("id, model_id, type");
  if (error) return dbFailure("deleteOption", error);
  const [deleted] = data;
  if (!deleted) return { ok: false, error: "not_found" };

  const audit = await auditOrFailed({
    actorId: user.id,
    action: "option.delete",
    entity: "config_options",
    entityId: id.data,
    details: { modelId: deleted.model_id, type: deleted.type },
  });
  if (audit) return audit;

  invalidateCatalog();
  refresh();
  return { ok: true, id: id.data };
}
