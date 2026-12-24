"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { checkOrder } from "@/app/[locale]/account/orders/actions";
import { timeLeft } from "@/lib/orders/state";

/** Seconds after opening the page at which the payment is looked up again. */
const LOOKUPS = [2, 6, 15, 30, 60];

/**
 * The time left to pay. While it runs, the payment is looked up a few times, so
 * the page moves on by itself when the money has arrived.
 */
export function OrderWatch({
  orderId,
  expiresAt,
  now: serverNow,
}: {
  orderId: string;
  expiresAt: string;
  /** The server's clock, so the first render is the same on both sides. */
  now: string;
}) {
  const t = useTranslations("Orders");
  const router = useRouter();
  const [now, setNow] = useState(() => new Date(serverNow));
  const until = new Date(expiresAt);
  const over = now >= until;

  useEffect(() => {
    // Counts from the server's time: the visitor's clock may be wrong.
    const offset = new Date(serverNow).getTime() - Date.now();
    const timer = setInterval(
      () => setNow(new Date(Date.now() + offset)),
      1000,
    );
    return () => clearInterval(timer);
  }, [serverNow]);

  useEffect(() => {
    let live = true;
    const look = async () => {
      const waits = await checkOrder(orderId).catch(() => true);
      if (live && !waits) router.refresh();
    };
    if (over) {
      void look().then(() => live && router.refresh());
      return () => {
        live = false;
      };
    }
    const timers = LOOKUPS.map((s) => setTimeout(look, s * 1000));
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
  }, [orderId, over, router]);

  return (
    <p>
      {t("timeLeft")}{" "}
      <span
        role="timer"
        className="font-heading text-2xl font-semibold tabular-nums"
      >
        {timeLeft(until, now)}
      </span>
    </p>
  );
}
