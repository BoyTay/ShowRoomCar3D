"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  type BookingResult,
  decideBooking,
  moveBooking,
} from "@/app/[locale]/admin/bookings/actions";
import { SlotPicker } from "@/components/bookings/slot-picker";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SlotDay } from "@/lib/bookings/slots";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

/** What staff can do with one visit; the page decides which steps apply. */
export function BookingActions({
  id,
  what,
  canConfirm,
  canChange,
  canComplete,
  days,
  taken,
}: {
  id: string;
  /** Who, which car and when. */
  what: string;
  canConfirm: boolean;
  canChange: boolean;
  canComplete: boolean;
  days: SlotDay[];
  taken: string[];
}) {
  const t = useTranslations("AdminBookings");
  const say = useToast();
  const field = useId();
  const [asking, setAsking] = useState<"move" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const [start, setStart] = useState("");
  const [pending, startTransition] = useTransition();
  const run = (step: () => Promise<BookingResult>) =>
    startTransition(async () => {
      const result = await step();
      say(
        result.ok
          ? { text: t(`done.${result.done}`) }
          : { error: true, text: t(`errors.${result.error}`) },
      );
    });
  const close = () => setAsking(null);

  return (
    <div className="flex flex-wrap gap-2">
      {canConfirm ? (
        <Button
          size="sm"
          loading={pending}
          onClick={() => run(() => decideBooking({ id, to: "confirmed" }))}
        >
          {t("confirm")}
        </Button>
      ) : null}
      {canComplete ? (
        <Button
          size="sm"
          loading={pending}
          onClick={() => run(() => decideBooking({ id, to: "completed" }))}
        >
          {t("complete")}
        </Button>
      ) : null}
      {canChange ? (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => {
              setStart("");
              setAsking("move");
            }}
          >
            {t("move")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => setAsking("reject")}
          >
            {t("reject")}
          </Button>
        </>
      ) : null}
      <Confirm
        open={asking === "move"}
        title={t("moveTitle")}
        text={t("moveText", { what })}
        action={t("moveAction")}
        disabled={!start}
        onClose={close}
        onConfirm={() => run(() => moveBooking({ id, start }))}
      >
        <SlotPicker days={days} taken={taken} onChange={setStart} />
      </Confirm>
      <Confirm
        open={asking === "reject"}
        title={t("rejectTitle")}
        text={what}
        action={t("reject")}
        danger
        disabled={!reason.trim()}
        onClose={close}
        onConfirm={() =>
          run(() => decideBooking({ id, to: "rejected", reason }))
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={field}>{t("reasonLabel")}</Label>
          <Textarea
            id={field}
            value={reason}
            maxLength={500}
            required
            onChange={(e) => setReason(e.currentTarget.value)}
          />
        </div>
      </Confirm>
    </div>
  );
}
