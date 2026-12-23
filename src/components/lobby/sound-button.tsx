"use client";

import { IconVolume, IconVolumeOff } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { chooseSound, useSoundOn } from "@/lib/sound";
import { cn } from "@/lib/utils";

/** Turns the showroom's sound on and off; `wide` shows the words from tablets up. */
export function SoundButton({
  wide = false,
  className,
}: {
  wide?: boolean;
  className?: string;
}) {
  const t = useTranslations("Lobby");
  const on = useSoundOn();
  const Icon = on ? IconVolume : IconVolumeOff;
  return (
    <Button
      type="button"
      variant="scene"
      aria-pressed={on}
      aria-label={t("sound")}
      title={t(on ? "soundOff" : "soundOn")}
      className={cn(wide ? "max-md:w-11 max-md:px-0" : "w-11 px-0", className)}
      onClick={() => chooseSound(!on)}
    >
      <Icon aria-hidden="true" />
      {wide ? <span className="max-md:hidden">{t("sound")}</span> : null}
    </Button>
  );
}
