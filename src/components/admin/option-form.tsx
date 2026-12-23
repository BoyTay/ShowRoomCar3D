"use client";

import { IconTrash } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useActionState, useState, useTransition } from "react";
import {
  type CatalogFormState,
  deleteOption,
  saveOption,
} from "@/app/[locale]/admin/models/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MATERIAL_KEY_BY_TYPE, OPTION_TYPES } from "@/lib/validation/catalog";
import type { Enums } from "@/types/database";
import { SaveStatus, TextField } from "./catalog-fields";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

export type OptionValues = {
  id: string;
  type: Enums<"option_type">;
  nameVi: string;
  nameEn: string;
  priceDelta: number;
  valueHex: string | null;
  isDefault: boolean;
};

/** Adds an option to `modelId`, or edits `option` when given. */
export function OptionForm({
  modelId,
  option,
}: {
  modelId: string;
  option?: OptionValues;
}) {
  const t = useTranslations("AdminCatalog");
  const [state, action, pending] = useActionState<CatalogFormState, FormData>(
    saveOption,
    null,
  );
  const p = `option-${option?.id ?? "new"}`;
  // Controlled, so the material shown always matches the selected type.
  const [type, setType] = useState<Enums<"option_type">>(
    option?.type ?? OPTION_TYPES[0],
  );
  const isDefault =
    state && !state.ok && state.values
      ? state.values.isDefault === "on"
      : (option?.isDefault ?? false);

  return (
    <form action={action} className="flex max-w-xl flex-col gap-3">
      {option ? <input type="hidden" name="id" value={option.id} /> : null}
      <input type="hidden" name="modelId" value={modelId} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${p}-type`}>{t("options.type")}</Label>
        <Select
          id={`${p}-type`}
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as Enums<"option_type">)}
        >
          {OPTION_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`options.types.${v}`)}
            </option>
          ))}
        </Select>
      </div>
      <TextField
        id={`${p}-nameVi`}
        name="nameVi"
        label={t("options.nameVi")}
        state={state}
        saved={option?.nameVi ?? ""}
        required
        maxLength={5000}
      />
      <TextField
        id={`${p}-nameEn`}
        name="nameEn"
        label={t("options.nameEn")}
        state={state}
        saved={option?.nameEn ?? ""}
        maxLength={5000}
      />
      <TextField
        id={`${p}-priceDelta`}
        name="priceDelta"
        label={t("options.priceDelta")}
        state={state}
        saved={String(option?.priceDelta ?? 0)}
        required
        inputMode="numeric"
        pattern="[0-9]+"
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${p}-materialKey`}>{t("options.materialKey")}</Label>
        <Input
          id={`${p}-materialKey`}
          name="materialKey"
          value={MATERIAL_KEY_BY_TYPE[type]}
          readOnly
          className="font-mono"
        />
      </div>
      <TextField
        id={`${p}-valueHex`}
        name="valueHex"
        label={t("options.valueHex")}
        hint={t("options.valueHexHint")}
        state={state}
        saved={option?.valueHex ?? ""}
        maxLength={7}
      />
      <label className="flex min-h-11 items-center gap-2.5 text-sm lg:min-h-8">
        <Checkbox name="isDefault" defaultChecked={isDefault} />
        {t("options.isDefault")}
      </label>
      <SaveStatus state={state} success={t("common.saved")} />
      <Button type="submit" loading={pending} className="self-start">
        {option ? t("common.save") : t("common.create")}
      </Button>
    </form>
  );
}

export function DeleteOption({ id, name }: { id: string; name: string }) {
  const t = useTranslations("AdminCatalog");
  const say = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-5 border-t pt-4">
      <Button
        variant="destructive"
        size="sm"
        loading={pending}
        onClick={() => setAsking(true)}
      >
        <IconTrash aria-hidden="true" />
        {t("options.delete")}
      </Button>
      <Confirm
        open={asking}
        title={t("options.confirmDelete", { name })}
        text={t("options.deleteText")}
        action={t("common.delete")}
        danger
        onClose={() => setAsking(false)}
        onConfirm={() =>
          startTransition(async () => {
            const data = new FormData();
            data.set("id", id);
            const result = await deleteOption(null, data);
            if (result?.ok) say({ text: t("common.deleted") });
            else if (result)
              say({ error: true, text: t(`common.errors.${result.error}`) });
          })
        }
      />
    </div>
  );
}
