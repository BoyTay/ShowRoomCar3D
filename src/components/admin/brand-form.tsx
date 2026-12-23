"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  type BrandFormState,
  saveBrand,
} from "@/app/[locale]/admin/brands/actions";
import { Button } from "@/components/ui/button";
import type { I18nText } from "@/lib/i18n-text";
import {
  PANEL_FORM,
  SaveStatus,
  TextAreaField,
  TextField,
} from "./catalog-fields";

export type BrandValues = {
  id: string;
  name: string;
  slug: string;
  country: string | null;
  description: I18nText | null;
};

/** Creates a brand, or edits `brand` when given. */
export function BrandForm({ brand }: { brand?: BrandValues }) {
  const t = useTranslations("AdminCatalog");
  const [state, action, pending] = useActionState<BrandFormState, FormData>(
    saveBrand,
    null,
  );
  const p = `brand-${brand?.id ?? "new"}`;

  return (
    <form action={action} className={PANEL_FORM}>
      {brand ? <input type="hidden" name="id" value={brand.id} /> : null}
      <TextField
        id={`${p}-name`}
        name="name"
        label={t("common.name")}
        state={state}
        saved={brand?.name ?? ""}
        required
        maxLength={100}
      />
      <TextField
        id={`${p}-slug`}
        name="slug"
        label={t("common.slug")}
        hint={t("common.slugHint")}
        state={state}
        saved={brand?.slug ?? ""}
        required
        maxLength={80}
      />
      <TextField
        id={`${p}-country`}
        name="country"
        label={t("brands.country")}
        state={state}
        saved={brand?.country ?? ""}
        maxLength={60}
      />
      <TextAreaField
        id={`${p}-descriptionVi`}
        name="descriptionVi"
        label={t("common.descriptionVi")}
        hint={t("common.descriptionHint")}
        state={state}
        saved={brand?.description?.vi ?? ""}
        maxLength={5000}
      />
      <TextAreaField
        id={`${p}-descriptionEn`}
        name="descriptionEn"
        label={t("common.descriptionEn")}
        state={state}
        saved={brand?.description?.en ?? ""}
        maxLength={5000}
      />
      <SaveStatus state={state} success={t("common.saved")} />
      <Button type="submit" loading={pending} className="self-start">
        {brand ? t("common.save") : t("common.create")}
      </Button>
    </form>
  );
}
