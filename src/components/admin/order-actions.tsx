"use client";

import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import {
  cancelByShowroom,
  completeOrder,
  type OrderResult,
  recordManualRefund,
  sendRefund,
} from "@/app/[locale]/admin/orders/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "./confirm";
import { useToast } from "./toaster";

/** Runs a step and says how it went. */
function useStep() {
  const t = useTranslations("AdminOrders");
  const say = useToast();
  const [pending, startTransition] = useTransition();
  const run = (step: () => Promise<OrderResult>) =>
    startTransition(async () => {
      const result = await step();
      say(
        result.ok
          ? {
              text: t(`done.${result.done}`),
              error: result.done === "cancelled_refund_failed",
            }
          : { error: true, text: t(`errors.${result.error}`) },
      );
    });
  return [pending, run] as const;
}

/** The ways on for an order that still holds its car. */
export function OrderActions({
  orderId,
  code,
  paid,
  amount,
}: {
  orderId: string;
  code: string;
  paid: boolean;
  amount: string;
}) {
  const t = useTranslations("AdminOrders");
  const id = useId();
  const [asking, setAsking] = useState<"complete" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [pending, run] = useStep();
  return (
    <div className="flex flex-wrap gap-2.5">
      {paid ? (
        <Button disabled={pending} onClick={() => setAsking("complete")}>
          {t("complete")}
        </Button>
      ) : null}
      <Button
        variant="outline"
        loading={pending}
        onClick={() => setAsking("cancel")}
      >
        {t("cancel")}
      </Button>
      <Confirm
        open={asking === "complete"}
        title={t("completeTitle")}
        text={t("completeText")}
        action={t("complete")}
        onClose={() => setAsking(null)}
        onConfirm={() => run(() => completeOrder(orderId))}
      />
      <Confirm
        open={asking === "cancel"}
        title={t("cancelTitle", { code })}
        text={t(paid ? "cancelPaid" : "cancelWaiting", { amount })}
        action={t("cancel")}
        danger
        disabled={!reason.trim()}
        onClose={() => setAsking(null)}
        onConfirm={() => run(() => cancelByShowroom({ orderId, reason }))}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={id}>{t("reasonLabel")}</Label>
          <Textarea
            id={id}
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

/** Gives one payment back. */
export function RefundButton({
  paymentId,
  amount,
  again,
}: {
  paymentId: string;
  amount: string;
  /** The gateway already turned it down once. */
  again: boolean;
}) {
  const t = useTranslations("AdminOrders");
  const [open, setOpen] = useState(false);
  const [pending, run] = useStep();
  const label = t(again ? "refundAgain" : "refund");
  return (
    <>
      <Button size="sm" loading={pending} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Confirm
        open={open}
        title={t("refundTitle", { amount })}
        text={t("refundText")}
        action={label}
        onClose={() => setOpen(false)}
        onConfirm={() => run(() => sendRefund(paymentId))}
      />
    </>
  );
}

/** Records a refund staff already made outside the website. */
export function RecordRefundButton({
  paymentId,
  amount,
}: {
  paymentId: string;
  amount: string;
}) {
  const t = useTranslations("AdminOrders");
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [pending, run] = useStep();
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        loading={pending}
        onClick={() => setOpen(true)}
      >
        {t("recordRefund")}
      </Button>
      <Confirm
        open={open}
        title={t("recordTitle", { amount })}
        text={t("recordText")}
        action={t("recordRefund")}
        disabled={!reference.trim()}
        onClose={() => setOpen(false)}
        onConfirm={() =>
          run(() => recordManualRefund({ paymentId, reference }))
        }
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor={id}>{t("referenceLabel")}</Label>
          <Input
            id={id}
            value={reference}
            maxLength={100}
            required
            autoComplete="off"
            onChange={(e) => setReference(e.currentTarget.value)}
          />
        </div>
      </Confirm>
    </>
  );
}
