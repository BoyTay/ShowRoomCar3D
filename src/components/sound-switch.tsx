"use client";

import { useTranslations } from "next-intl";
import { chooseSound, useSoundOn } from "@/lib/sound";
import { SettingSwitch } from "./setting-switch";

/** The same switch as the button in the showroom. */
export function SoundSwitch() {
  const t = useTranslations("Settings");
  return (
    <SettingSwitch
      label={t("sound")}
      hint={t("soundHint")}
      checked={useSoundOn()}
      onChange={chooseSound}
    />
  );
}
