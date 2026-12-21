"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import {
  auditOrFailed,
  dbFailure,
  staffOrNull,
} from "@/lib/admin/catalog-action";
import {
  failedFields,
  readFields,
  type SaveState,
  withValues,
} from "@/lib/admin/catalog-form";
import { invalidateCatalog } from "@/lib/catalog/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { brandSchema } from "@/lib/validation/catalog";

export type BrandFormState = SaveState;

const FIELDS = [
  "id",
  "name",
  "slug",
  "country",
  "descriptionVi",
  "descriptionEn",
] as const;

/**
 * Creates (no `id`) or updates a brand. Staff only, checked here because Server
 * Actions can be called directly. Writes through the session client, so the
 * staff RLS policies apply as well.
 */
export async function saveBrand(
  _prev: BrandFormState,
  formData: FormData,
): Promise<BrandFormState> {
  const user = await staffOrNull();
  if (!user) return { ok: false, error: "forbidden" };

  const values = readFields(formData, FIELDS);
  let id: string | null = null;
  if (values.id !== "") {
    const parsedId = z.uuid().safeParse(values.id);
    if (!parsedId.success)
      return withValues({ ok: false, error: "not_found" }, values);
    id = parsedId.data;
  }

  const parsed = brandSchema.safeParse({
    name: values.name,
    slug: values.slug,
    country: values.country,
    description: { vi: values.descriptionVi, en: values.descriptionEn },
  });
  if (!parsed.success) {
    return withValues(
      { ok: false, error: "invalid", fields: failedFields(parsed.error) },
      values,
    );
  }

  const supabase = await createServerSupabase();
  let savedId: string;
  if (id === null) {
    const { data, error } = await supabase
      .from("brands")
      .insert(parsed.data)
      .select("id")
      .single();
    if (error) return withValues(dbFailure("saveBrand", error), values);
    savedId = data.id;
  } else {
    const { data, error } = await supabase
      .from("brands")
      .update(parsed.data)
      .eq("id", id)
      .select("id");
    if (error) return withValues(dbFailure("saveBrand", error), values);
    if (!data.length)
      return withValues({ ok: false, error: "not_found" }, values);
    savedId = id;
  }

  // A brand renamed is a new name on every public car page of that brand.
  if (id !== null) invalidateCatalog();

  const audit = await auditOrFailed({
    actorId: user.id,
    action: id === null ? "brand.create" : "brand.update",
    entity: "brands",
    entityId: savedId,
    details: { name: parsed.data.name, slug: parsed.data.slug },
  });
  if (audit) return audit;

  refresh();
  return { ok: true, id: savedId };
}
