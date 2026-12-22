import { IconX } from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { toSearchParams, type CarFilters } from "@/lib/catalog/filters";
import { formatMoney } from "@/lib/money";

/** What the list is filtered by; each chip is a link to the list without it. */
export function FilterChips({
  filters,
  brands,
}: {
  filters: CarFilters;
  brands: { slug: string; name: string }[];
}) {
  const t = useTranslations("Cars.filters");
  const locale = useLocale() as Locale;
  const money = (vnd: number) => formatMoney(vnd, "VND", locale);

  const chips: { label: string; without: Partial<CarFilters> }[] = [];
  const add = (label: string, without: Partial<CarFilters>) =>
    chips.push({ label, without });

  if (filters.q) add(t("chips.q", { q: filters.q }), { q: undefined });
  for (const slug of filters.brands)
    add(brands.find((b) => b.slug === slug)?.name ?? slug, {
      brands: filters.brands.filter((b) => b !== slug),
    });
  if (filters.min !== undefined)
    add(t("chips.min", { price: money(filters.min) }), { min: undefined });
  if (filters.max !== undefined)
    add(t("chips.max", { price: money(filters.max) }), { max: undefined });
  if (filters.yearFrom !== undefined)
    add(t("chips.yearFrom", { year: String(filters.yearFrom) }), {
      yearFrom: undefined,
    });
  if (filters.yearTo !== undefined)
    add(t("chips.yearTo", { year: String(filters.yearTo) }), {
      yearTo: undefined,
    });
  if (filters.body) add(t(`bodyTypes.${filters.body}`), { body: undefined });
  if (filters.fuel) add(t(`fuels.${filters.fuel}`), { fuel: undefined });
  if (filters.condition)
    add(t(`conditions.${filters.condition}`), { condition: undefined });

  if (chips.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label={t("chips.label")}>
      {chips.map(({ label, without }) => {
        const query = toSearchParams(filters, { ...without, page: 1 });
        return (
          <li key={label}>
            <Link
              href={query ? `/cars?${query}` : "/cars"}
              aria-label={t("chips.remove", { label })}
              className="border-selected hover:bg-muted flex min-h-11 items-center gap-2 rounded-lg border pr-2.5 pl-3.5 text-sm font-medium lg:min-h-9"
            >
              {label}
              <IconX aria-hidden="true" className="size-4" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
