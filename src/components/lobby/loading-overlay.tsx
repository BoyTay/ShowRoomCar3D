"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { progressRatio } from "./glb-loader";
import { useLobby } from "./lobby-store";

/** The overlay gives up after this long even if the focused car is still loading. */
export const OVERLAY_TIMEOUT_MS = 8_000;

/** DOM overlay over the hall while the focused car is being prepared. */
export function LoadingOverlay() {
  const t = useTranslations("Lobby");
  const ready = useLobby((s) => s.ready);
  const load = useLobby((s) => {
    const car = s.cars[s.focusedIndex];
    return car ? s.load[car.slug] : undefined;
  });
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setTimedOut(true), OVERLAY_TIMEOUT_MS);
    return () => clearTimeout(id);
  }, []);

  if (ready || timedOut) return null;
  const ratio = load ? progressRatio(load.loaded, load.total) : null;
  return (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 bottom-10 z-[2] mx-auto flex w-64 flex-col items-center gap-2 text-sm text-white/80"
    >
      <p>{t("loading")}</p>
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full bg-[#d8c7a0] transition-[width] duration-150"
          style={{ width: `${Math.round((ratio ?? 0) * 100)}%` }}
        />
      </div>
    </div>
  );
}
