"use client";

import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { compareHref, MAX_COMPARE } from "@/lib/compare";
import {
  removeCompared,
  setCompared,
  useComparedCars,
} from "@/lib/compare-selection";
import { cn } from "@/lib/utils";

/**
 * The cars picked so far and the way to the comparison. Stays at the foot of
 * the screen while the list it belongs to (its parent) is in view.
 */
export function CompareBar({ className }: { className?: string }) {
  const t = useTranslations("Compare");
  const cars = useComparedCars();
  if (cars.length === 0) return null;
  return (
    <section
      aria-label={t("bar")}
      data-foot="tall"
      className={cn(
        "bg-card sticky bottom-4 z-20 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border p-3 shadow-lg sm:px-4",
        className,
      )}
    >
      <p role="status" className="text-sm font-semibold">
        {t("picked", { count: cars.length, max: MAX_COMPARE })}
      </p>
      <ul className="mr-auto flex min-w-0 flex-wrap gap-x-2 max-sm:hidden">
        {cars.map(({ slug, name }) => (
          <li key={slug}>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t("remove", { name })}
              onClick={() => removeCompared(slug)}
            >
              {name}
              <IconX aria-hidden="true" className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2 max-sm:ml-auto">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setCompared([])}
        >
          {t("clear")}
        </Button>
        {cars.length > 1 ? (
          <Link
            href={compareHref(cars.map((car) => car.slug))}
            prefetch={false}
            className={buttonVariants({ size: "sm" })}
          >
            {t("show")}
          </Link>
        ) : (
          <span className="text-muted-foreground text-sm">{t("oneMore")}</span>
        )}
      </div>
    </section>
  );
}
