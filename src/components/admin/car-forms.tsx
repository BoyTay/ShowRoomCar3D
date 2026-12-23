"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import {
  type CarFormState,
  createCar,
} from "@/app/[locale]/admin/cars/actions";
import { Button } from "@/components/ui/button";
import type { I18nText } from "@/lib/i18n-text";
import { MODEL_LICENSES } from "@/lib/validation/catalog";
import { Constants, type Enums } from "@/types/database";
import {
  FORM_GRID,
  SaveStatus,
  SelectField,
  TextAreaField,
  TextField,
} from "./catalog-fields";

export type CarValues = {
  id: string;
  modelId: string;
  slug: string;
  vin: string | null;
  year: number;
  price: number;
  condition: Enums<"car_condition">;
  fuelType: Enums<"fuel_type">;
  mileageKm: number;
  description: I18nText | null;
};

export type SpecsValues = {
  horsepower: number | null;
  torqueNm: number | null;
  topSpeedKmh: number | null;
  accel0100: number | null;
  transmission: string | null;
};

export type LicenseValues = {
  modelLicense: string | null;
  modelAuthor: string | null;
  modelSourceUrl: string | null;
  modelDownloadedAt: string | null;
};

const blank = (v: number | string | null | undefined) =>
  v === null || v === undefined ? "" : String(v);

/** Description inputs, shared by the new-car form and the editor. */
export function DescriptionFields({
  p,
  state,
  description,
}: {
  p: string;
  state: CarFormState;
  description: I18nText | null;
}) {
  const t = useTranslations("AdminCars.fields");
  return (
    <>
      <TextAreaField
        id={`${p}-descriptionVi`}
        name="descriptionVi"
        label={t("descriptionVi")}
        hint={t("descriptionHint")}
        state={state}
        saved={description?.vi ?? ""}
        maxLength={5000}
      />
      <TextAreaField
        id={`${p}-descriptionEn`}
        name="descriptionEn"
        label={t("descriptionEn")}
        state={state}
        saved={description?.en ?? ""}
        maxLength={5000}
      />
    </>
  );
}

/** Model, price and the other general facts of a car; blank without `car`. */
export function GeneralFields({
  p,
  state,
  models,
  car,
}: {
  p: string;
  state: CarFormState;
  models: { id: string; label: string }[];
  car?: CarValues;
}) {
  const t = useTranslations("AdminCatalog.common");
  const tf = useTranslations("AdminCars.fields");
  const tCond = useTranslations("Cars.filters.conditions");
  const tFuel = useTranslations("Cars.filters.fuels");
  return (
    <>
      <SelectField
        id={`${p}-modelId`}
        name="modelId"
        label={tf("model")}
        state={state}
        saved={car?.modelId ?? models[0]?.id ?? ""}
        options={models.map((m) => ({ value: m.id, label: m.label }))}
      />
      <TextField
        id={`${p}-slug`}
        name="slug"
        label={tf("slug")}
        hint={t("slugHint")}
        state={state}
        saved={car?.slug ?? ""}
        required
        maxLength={80}
      />
      <TextField
        id={`${p}-vin`}
        name="vin"
        label={tf("vin")}
        hint={tf("vinHint")}
        state={state}
        saved={car?.vin ?? ""}
        maxLength={17}
        pattern="([A-HJ-NPR-Z0-9]{17})?"
      />
      <TextField
        id={`${p}-year`}
        name="year"
        label={tf("year")}
        state={state}
        saved={blank(car?.year ?? new Date().getFullYear())}
        required
        inputMode="numeric"
        pattern="[0-9]{4}"
        maxLength={4}
      />
      <TextField
        id={`${p}-price`}
        name="price"
        label={tf("price")}
        state={state}
        saved={blank(car?.price)}
        required
        inputMode="numeric"
        pattern="[0-9]+"
        maxLength={14}
      />
      <SelectField
        id={`${p}-condition`}
        name="condition"
        label={tf("condition")}
        state={state}
        saved={car?.condition ?? Constants.public.Enums.car_condition[0]}
        options={Constants.public.Enums.car_condition.map((v) => ({
          value: v,
          label: tCond(v),
        }))}
      />
      <SelectField
        id={`${p}-fuelType`}
        name="fuelType"
        label={tf("fuelType")}
        state={state}
        saved={car?.fuelType ?? Constants.public.Enums.fuel_type[0]}
        options={Constants.public.Enums.fuel_type.map((v) => ({
          value: v,
          label: tFuel(v),
        }))}
      />
      <TextField
        id={`${p}-mileageKm`}
        name="mileageKm"
        label={tf("mileageKm")}
        state={state}
        saved={blank(car?.mileageKm ?? 0)}
        required
        inputMode="numeric"
        pattern="[0-9]+"
        maxLength={10}
      />
    </>
  );
}

/** Adds a car, hidden at first, and goes on to its page. */
export function NewCarForm({
  models,
}: {
  models: { id: string; label: string }[];
}) {
  const t = useTranslations("AdminCatalog.common");
  const [state, action, pending] = useActionState<CarFormState, FormData>(
    createCar,
    null,
  );
  return (
    <form action={action} className={FORM_GRID}>
      <GeneralFields p="car-new" state={state} models={models} />
      <DescriptionFields p="car-new" state={state} description={null} />
      <SaveStatus state={state} success={t("saved")} />
      <Button type="submit" loading={pending}>
        {t("create")}
      </Button>
    </form>
  );
}

export function SpecsFields({
  p,
  state,
  specs,
}: {
  p: string;
  state: CarFormState;
  specs: SpecsValues | null;
}) {
  const t = useTranslations("AdminCars");
  return (
    <>
      <p className="text-muted-foreground text-sm">{t("specs.blankHint")}</p>
      <TextField
        id={`${p}-horsepower`}
        name="horsepower"
        label={t("specs.horsepower")}
        state={state}
        saved={blank(specs?.horsepower)}
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
      />
      <TextField
        id={`${p}-torqueNm`}
        name="torqueNm"
        label={t("specs.torqueNm")}
        state={state}
        saved={blank(specs?.torqueNm)}
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
      />
      <TextField
        id={`${p}-topSpeedKmh`}
        name="topSpeedKmh"
        label={t("specs.topSpeedKmh")}
        state={state}
        saved={blank(specs?.topSpeedKmh)}
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
      />
      <TextField
        id={`${p}-accel0100`}
        name="accel0100"
        label={t("specs.accel0100")}
        hint={t("specs.accelHint")}
        state={state}
        saved={blank(specs?.accel0100)}
        inputMode="decimal"
        pattern="[0-9]*([.,][0-9]{1,2})?"
        maxLength={5}
      />
      <TextField
        id={`${p}-transmission`}
        name="transmission"
        label={t("specs.transmission")}
        state={state}
        saved={specs?.transmission ?? ""}
        maxLength={100}
      />
    </>
  );
}

/** The licence and credit of the car's 3D model. */
export function LicenseFields({
  p,
  state,
  license,
}: {
  p: string;
  state: CarFormState;
  license: LicenseValues;
}) {
  const t = useTranslations("AdminCars");
  return (
    <>
      <p className="text-muted-foreground text-sm">{t("license.hint")}</p>
      <SelectField
        id={`${p}-modelLicense`}
        name="modelLicense"
        label={t("license.license")}
        state={state}
        saved={license.modelLicense ?? ""}
        options={[
          ...(license.modelLicense
            ? []
            : [{ value: "", label: t("license.pick") }]),
          ...MODEL_LICENSES.map((v) => ({ value: v, label: v })),
        ]}
      />
      <TextField
        id={`${p}-modelAuthor`}
        name="modelAuthor"
        label={t("license.author")}
        state={state}
        saved={license.modelAuthor ?? ""}
        required
        maxLength={200}
      />
      <TextField
        id={`${p}-modelSourceUrl`}
        name="modelSourceUrl"
        label={t("license.sourceUrl")}
        hint={t("license.sourceUrlHint")}
        state={state}
        saved={license.modelSourceUrl ?? ""}
        required
        type="url"
        pattern="https://.+"
        maxLength={2000}
      />
      <TextField
        id={`${p}-modelDownloadedAt`}
        name="modelDownloadedAt"
        label={t("license.downloadedAt")}
        state={state}
        saved={license.modelDownloadedAt ?? ""}
        required
        type="date"
      />
    </>
  );
}
