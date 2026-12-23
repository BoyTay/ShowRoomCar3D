"use client";

import { useTranslations } from "next-intl";
import {
  chooseReducedMotion,
  useDeviceReducedMotion,
  usePrefersReducedMotion,
} from "@/lib/reduced-motion";
import { SettingSwitch } from "./setting-switch";

/** Less motion on this browser. When the device already asks for it, it stays on. */
export function MotionSwitch() {
  const t = useTranslations("Settings");
  const device = useDeviceReducedMotion();
  return (
    <SettingSwitch
      label={t("motion")}
      hint={t(device ? "motionDevice" : "motionHint")}
      checked={usePrefersReducedMotion()}
      disabled={device}
      onChange={chooseReducedMotion}
    />
  );
}
