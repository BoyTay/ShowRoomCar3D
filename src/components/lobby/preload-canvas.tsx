"use client";

import dynamic from "next/dynamic";

const Nothing = { default: () => null };

/**
 * Puts low-priority preload links for the 3D bundle into the HTML, so it
 * downloads next to the page's own scripts instead of after hydration. Draws
 * nothing, and never loads three on the server.
 */
export const PreloadCanvas = dynamic(() =>
  typeof window === "undefined"
    ? Promise.resolve(Nothing)
    : import("./lobby-canvas").then(
        () => Nothing,
        // The hall asks again itself, and reports the failure.
        () => Nothing,
      ),
);
