"use client";

import { useEffect, useLayoutEffect } from "react";
import { markReducedMotion } from "@/lib/reduced-motion";

/**
 * What the style sheet cannot find out by itself: the visitor's choice about
 * motion, and where the mouse is over a car card (for the light on its photo).
 */
export function SiteEffects() {
  // Again after a change of language, which renders a new <html>.
  useLayoutEffect(markReducedMotion, []);

  useEffect(() => {
    if (!matchMedia("(hover: hover)").matches) return;
    const onMove = (e: PointerEvent) => {
      const photo = (e.target as Element)
        .closest?.(".car-card")
        ?.querySelector<HTMLElement>(".car-photo");
      if (!photo) return;
      const box = photo.getBoundingClientRect();
      photo.style.setProperty("--x", `${e.clientX - box.left}px`);
      photo.style.setProperty("--y", `${e.clientY - box.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);

  return null;
}
