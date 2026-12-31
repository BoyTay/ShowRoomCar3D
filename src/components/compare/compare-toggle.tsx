"use client";

import { IconCheck, IconPlus } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { compareHref, MAX_COMPARE } from "@/lib/compare";
import { toggleCompared, useComparedCars } from "@/lib/compare-selection";
import { cn } from "@/lib/utils";

/**
 * Picks a car for comparing. `link` adds the way to the comparison, for places
 * without a <CompareBar>.
 */
export function CompareToggle({
  slug,
  name,
  link = false,
  className,
}: {
  slug: string;
  /** With the year: two cars may be the same model. */
  name: string;
  link?: boolean;
  className?: string;
}) {
  const t = useTranslations("Compare");
  const cars = useComparedCars();
  const picked = cars.some((car) => car.slug === slug);
  const full = !picked && cars.length >= MAX_COMPARE;
  const Icon = picked ? IconCheck : IconPlus;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={picked}
        aria-label={t("toggle", { name })}
        title={full ? t("full", { max: MAX_COMPARE }) : undefined}
        disabled={full}
        onClick={() => toggleCompared({ slug, name })}
        className="-ml-3"
      >
        <Icon aria-hidden="true" />
        {t("compare")}
      </Button>
      {link && cars.length > 0 ? (
        <Link
          href={compareHref(cars.map((car) => car.slug))}
          prefetch={false}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {t("open", { count: cars.length })}
        </Link>
      ) : null}
    </div>
  );
}
