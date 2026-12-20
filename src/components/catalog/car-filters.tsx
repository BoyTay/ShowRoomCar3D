import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { CAR_SORTS, type CarFilters } from "@/lib/catalog/filters";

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

const SELECT_CLASS =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2 text-sm outline-none focus-visible:ring-3";

/**
 * Plain GET form (no client JS): submitting reloads /cars with the new query
 * and, because there is no `page` field, returns to page 1.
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
      method="get"
      role="search"
      aria-label={t("title")}
      className="flex flex-col gap-4"
    >
      <label className="flex flex-col gap-1 text-sm">
        {t("search")}
        <Input
          name="q"
          type="search"
          defaultValue={filters.q ?? ""}
          maxLength={80}
        />
      </label>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1 text-sm">{t("brands")}</legend>
        {brands.map((b) => (
          <label key={b.slug} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="brand"
              value={b.slug}
              defaultChecked={filters.brands.includes(b.slug)}
              className="size-4"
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
        <select
          name="body"
          defaultValue={filters.body ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">{t("any")}</option>
          {BODY_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`bodyTypes.${v}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t("fuel")}
        <select
          name="fuel"
          defaultValue={filters.fuel ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">{t("any")}</option>
          {FUEL_TYPES.map((v) => (
            <option key={v} value={v}>
              {t(`fuels.${v}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t("condition")}
        <select
          name="condition"
          defaultValue={filters.condition ?? ""}
          className={SELECT_CLASS}
        >
          <option value="">{t("any")}</option>
          {CONDITIONS.map((v) => (
            <option key={v} value={v}>
              {t(`conditions.${v}`)}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm">
        {t("sort")}
        <select
          name="sort"
          defaultValue={filters.sort}
          className={SELECT_CLASS}
        >
          {CAR_SORTS.map((v) => (
            <option key={v} value={v}>
              {t(`sorts.${v}`)}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-4">
        <Button type="submit">{t("apply")}</Button>
        <Link href="/cars" className="text-sm underline">
          {t("clear")}
        </Link>
      </div>
    </form>
  );
}
