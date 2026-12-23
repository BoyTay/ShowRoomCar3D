import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import type { CarFilters } from "@/lib/catalog/filters";

const BODY_TYPES = [
  "coupe",
  "convertible",
  "roadster",
  "sedan",
  "suv",
  "hatchback",
] as const;
const FUEL_TYPES = ["petrol", "diesel", "hybrid", "electric"] as const;
const CONDITIONS = ["new", "used"] as const;

/** The form's id: the sort box and the phone's "Filter" button point at it. */
export const FILTERS_ID = "car-filters";

/**
 * Plain GET form (no client JS): submitting reloads /cars with the new query
 * and, because there is no `page` field, returns to page 1. On phones it is a
 * native popover that slides over the foot of the page (Esc or a tap outside
 * closes it); from 1024 px it stands beside the list. The sort box is outside,
 * joined by `form`.
 */
export function CarFilterForm({
  filters,
  brands,
}: {
  filters: CarFilters;
  brands: { slug: string; name: string }[];
}) {
  const t = useTranslations("Cars.filters");

  return (
    <form
      id={FILTERS_ID}
      popover="auto"
      method="get"
      role="search"
      aria-label={t("title")}
      className="max-lg:bg-card max-lg:open:animate-from-bottom text-foreground flex-col gap-4 backdrop:bg-black/70 open:flex max-lg:inset-x-0 max-lg:top-auto max-lg:bottom-0 max-lg:m-0 max-lg:max-h-[88svh] max-lg:w-full max-lg:max-w-none max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:rounded-t-xl max-lg:px-5 lg:static lg:m-0 lg:flex lg:w-auto lg:overflow-visible lg:bg-transparent"
    >
      <div className="bg-card sticky top-0 z-10 flex items-center justify-between pt-3 lg:hidden">
        <h2 className="text-lg">{t("title")}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          popoverTarget={FILTERS_ID}
          popoverTargetAction="hide"
          aria-label={t("close")}
        >
          <IconX aria-hidden="true" />
        </Button>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        {t("search")}
        <Input
          name="q"
          type="search"
          defaultValue={filters.q ?? ""}
          maxLength={80}
        />
      </label>

      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm">{t("brands")}</legend>
        {brands.map((b) => (
          <label
            key={b.slug}
            className="flex min-h-11 items-center gap-2.5 text-sm lg:min-h-8"
          >
            <Checkbox
              name="brand"
              value={b.slug}
              defaultChecked={filters.brands.includes(b.slug)}
            />
            {b.name}
          </label>
        ))}
      </fieldset>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-sm">
          {t("priceMin")}
          <Input
            name="min"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            defaultValue={filters.min ?? ""}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("priceMax")}
          <Input
            name="max"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            defaultValue={filters.max ?? ""}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("yearFrom")}
          <Input
            name="yearFrom"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2100}
            defaultValue={filters.yearFrom ?? ""}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {t("yearTo")}
          <Input
            name="yearTo"
            type="number"
            inputMode="numeric"
            min={1900}
            max={2100}
            defaultValue={filters.yearTo ?? ""}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        {t("body")}
        <Select name="body" defaultValue={filters.body ?? ""}>
          <option value="">{t("any")}</option>
          {BODY_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`bodyTypes.${v}`)}
            </option>
          ))}
        </Select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t("fuel")}
        <Select name="fuel" defaultValue={filters.fuel ?? ""}>
          <option value="">{t("any")}</option>
          {FUEL_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`fuels.${v}`)}
            </option>
          ))}
        </Select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t("condition")}
        <Select name="condition" defaultValue={filters.condition ?? ""}>
          <option value="">{t("any")}</option>
          {CONDITIONS.map((v) => (
            <option key={v} value={v}>
              {t(`conditions.${v}`)}
            </option>
          ))}
        </Select>
      </label>

      <div className="max-lg:bg-card flex items-center gap-2 max-lg:sticky max-lg:bottom-0 max-lg:py-3">
        <Button type="submit" size="lg" className="max-lg:flex-1">
          {t("apply")}
        </Button>
        <Link
          href="/cars"
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          {t("clear")}
        </Link>
      </div>
    </form>
  );
}
