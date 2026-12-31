"use client";

import { IconPlus, IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  removeCompared,
  setCompared,
  type ComparedCar,
} from "@/lib/compare-selection";

/** To the same comparison without one car, which also leaves the visitor's picks. */
export function RemoveLink({
  slug,
  name,
  href,
}: ComparedCar & { href: string }) {
  const t = useTranslations("Compare");
  return (
    <Link
      href={href}
      replace
      scroll={false}
      prefetch={false}
      aria-label={t("remove", { name })}
      title={t("remove", { name })}
      onClick={() => removeCompared(slug)}
      className={buttonVariants({ variant: "scene", size: "icon-sm" })}
    >
      <IconX aria-hidden="true" />
    </Link>
  );
}

/**
 * To the list, to pick another car. The cars on this page become the visitor's
 * picks first: they may have come with a link from someone else.
 */
export function AddLink({ cars }: { cars: ComparedCar[] }) {
  const t = useTranslations("Compare");
  return (
    <Link
      href="/cars"
      onClick={() => setCompared(cars)}
      className={buttonVariants({ variant: "outline" })}
    >
      <IconPlus aria-hidden="true" />
      {t("add")}
    </Link>
  );
}
