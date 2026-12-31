"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { moveInquiry } from "@/app/[locale]/admin/inquiries/actions";
import { Button } from "@/components/ui/button";
import type { InquiryStatus } from "@/lib/inquiries/queries";
import { useToast } from "./toaster";

const NEXT: Record<InquiryStatus, InquiryStatus[]> = {
  new: ["in_progress", "closed"],
  in_progress: ["closed"],
  closed: ["in_progress"],
};

export function InquiryActions({
  id,
  status,
  who,
}: {
  id: string;
  status: InquiryStatus;
  who: string;
}) {
  const t = useTranslations("AdminInquiries");
  const say = useToast();
  const [pending, startTransition] = useTransition();
  const label = (to: InquiryStatus) =>
    t(status === "closed" ? "reopen" : `move.${to}`);
  return (
    <div className="flex flex-wrap gap-2">
      {NEXT[status].map((to) => (
        <Button
          key={to}
          size="sm"
          variant="outline"
          disabled={pending}
          aria-label={`${label(to)}: ${who}`}
          onClick={() =>
            startTransition(async () => {
              const result = await moveInquiry({ id, from: status, to });
              say(
                result.ok
                  ? { text: t("moved", { tab: t(`show.${to}`) }) }
                  : { error: true, text: t(`errors.${result.error}`) },
              );
            })
          }
        >
          {label(to)}
        </Button>
      ))}
    </div>
  );
}
