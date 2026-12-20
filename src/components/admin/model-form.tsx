"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  type CatalogFormState,
  saveModel,
} from "@/app/[locale]/admin/models/actions";
import { Button } from "@/components/ui/button";
import type { I18nText } from "@/lib/i18n-text";
import { Constants, type Enums } from "@/types/database";
import {
  SaveStatus,
  SelectField,
  TextAreaField,
  TextField,
} from "./catalog-fields";

export type ModelValues = {
  id: string;
  brandId: string;
  name: string;
  slug: string;
  bodyType: Enums<"body_type">;
  description: I18nText | null;
};

/** Creates a car model, or edits `model` when given. */
export function ModelForm({
  brands,
  model,
}: {
  brands: { id: string; name: string }[];
  model?: ModelValues;
}) {
  const t = useTranslations("AdminCatalog");
  const tBody = useTranslations("Cars.filters.bodyTypes");
  const [state, action, pending] = useActionState<CatalogFormState, FormData>(
    saveModel,
    null,
  );
  const p = `model-${model?.id ?? "new"}`;

  return (
    <form action={action} className="flex max-w-xl flex-col gap-3">
      {model ? <input type="hidden" name="id" value={model.id} /> : null}
      <SelectField
        id={`${p}-brandId`}
        name="brandId"
        label={t("models.brand")}
        state={state}
        saved={model?.brandId ?? brands[0]?.id ?? ""}
        options={brands.map((b) => ({ value: b.id, label: b.name }))}
      />
      <TextField
        id={`${p}-name`}
        name="name"
        label={t("common.name")}
        state={state}
        saved={model?.name ?? ""}
        required
        maxLength={100}
      />
      <TextField
        id={`${p}-slug`}
        name="slug"
        label={t("common.slug")}
        hint={t("common.slugHint")}
        state={state}
        saved={model?.slug ?? ""}
        required
        maxLength={80}
      />
      <SelectField
        id={`${p}-bodyType`}
        name="bodyType"
        label={t("models.bodyType")}
        state={state}
        saved={model?.bodyType ?? Constants.public.Enums.body_type[0]}
        options={Constants.public.Enums.body_type.map((v) => ({
          value: v,
          label: tBody(v),
        }))}
      />
      <TextAreaField
        id={`${p}-descriptionVi`}
        name="descriptionVi"
        label={t("common.descriptionVi")}
        hint={t("common.descriptionHint")}
        state={state}
        saved={model?.description?.vi ?? ""}
        maxLength={5000}
      />
      <TextAreaField
        id={`${p}-descriptionEn`}
        name="descriptionEn"
        label={t("common.descriptionEn")}
        state={state}
        saved={model?.description?.en ?? ""}
        maxLength={5000}
      />
      <SaveStatus state={state} success={t("common.saved")} />
      <Button type="submit" disabled={pending} className="self-start">
        {model ? t("common.save") : t("common.create")}
      </Button>
    </form>
  );
}
