"use client";

import { IconSearch } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { usePathname, useRouter } from "@/i18n/navigation";

const CARS = "/admin/cars";

/** Finds cars from any admin page. On the cars page the open tab stays. */
export function CarSearch() {
  const t = useTranslations("AdminCars.list");
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const here = path === CARS;
  const typed = here ? (params.get("q") ?? "") : "";

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 sm:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q")).trim();
        const next = new URLSearchParams(here ? params : undefined);
        next.delete("page");
        if (q) next.set("q", q);
        else next.delete("q");
        router.push(`${CARS}${next.size ? `?${next}` : ""}`);
      }}
    >
      <IconSearch
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
      />
      <Input
        // A new address brings its own words into the box.
        key={typed}
        name="q"
        type="search"
        defaultValue={typed}
        maxLength={100}
        aria-label={t("searchLabel")}
        placeholder={t("searchLabel")}
        className="pl-10"
      />
    </form>
  );
}
