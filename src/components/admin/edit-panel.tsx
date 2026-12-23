"use client";

import { IconX } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/**
 * The form beside a list. Opening it is a link, so it has an address and Back
 * closes it. Give it a `key` per item: each one starts at its heading.
 */
export function EditPanel({
  title,
  closeHref,
  children,
}: {
  title: string;
  closeHref: string;
  children: ReactNode;
}) {
  const t = useTranslations("AdminCatalog.common");
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <section
      aria-labelledby={id}
      className="animate-in fade-in rounded-lg border p-5 duration-200 motion-reduce:animate-none"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2
          ref={heading}
          id={id}
          tabIndex={-1}
          className="scroll-mt-24 pt-1.5 text-lg leading-snug font-semibold outline-none"
        >
          {title}
        </h2>
        <Link
          href={closeHref}
          scroll={false}
          aria-label={t("cancel")}
          className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        >
          <IconX aria-hidden="true" />
        </Link>
      </div>
      {children}
    </section>
  );
}
