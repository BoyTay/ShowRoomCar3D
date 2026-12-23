"use client";

import { useTranslations } from "next-intl";
import {
  chooseReducedMotion,
  useDeviceReducedMotion,
  usePrefersReducedMotion,
} from "@/lib/reduced-motion";

/** Less motion on this browser. When the device already asks for it, it stays on. */
export function MotionSwitch() {
  const t = useTranslations("Settings");
  const device = useDeviceReducedMotion();
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-[0.9375rem]">
      <span>
        {t("motion")}
        <span className="text-muted-foreground block text-sm">
          {t(device ? "motionDevice" : "motionHint")}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={usePrefersReducedMotion()}
        disabled={device}
        onChange={(e) => chooseReducedMotion(e.currentTarget.checked)}
        className="border-input bg-background before:bg-muted-foreground checked:bg-primary checked:before:bg-primary-foreground h-6.5 w-11 shrink-0 cursor-pointer appearance-none rounded-full border before:m-[3px] before:block before:size-4.5 before:rounded-full before:transition-[translate] checked:before:translate-x-4.5"
      />
    </label>
  );
}
