"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/select";
import { usePathname, useRouter } from "@/i18n/navigation";
import { STOCK_SORTS, type StockSort } from "@/lib/admin/stock";

/** The order of the car list; it is in the address, like the open tab. */
export function SortSelect({ value }: { value: StockSort }) {
  const t = useTranslations("AdminCars.list");
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <label className="text-muted-foreground flex items-center gap-2.5 px-3 pb-2 text-[0.9375rem] sm:pt-2">
      {t("sort")}
      <Select
        value={value}
        className="w-auto"
        onChange={(e) => {
          const next = new URLSearchParams(params);
          next.delete("page");
          next.set("sort", e.currentTarget.value);
          router.replace(`${path}?${next}`, { scroll: false });
        }}
      >
        {STOCK_SORTS.map((key) => (
          <option key={key} value={key}>
            {t(`sorts.${key}`)}
          </option>
        ))}
      </Select>
    </label>
  );
}
