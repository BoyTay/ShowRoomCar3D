"use client";

import dynamic from "next/dynamic";

const Nothing = { default: () => null };

type Load = () => Promise<typeof import("./lobby-canvas")>;

let load: Load;

/** Keeps `run` for `loadCanvas`; the preload itself draws nothing. */
function keep(run: Load) {
  load = run;
  return () =>
    typeof window === "undefined"
      ? Promise.resolve(Nothing)
      : run().then(
          () => Nothing,
          // The hall asks again itself, and reports the failure.
          () => Nothing,
        );
}

/**
 * Puts low-priority preload links for the 3D bundle into the HTML, so it
 * downloads next to the page's own scripts instead of after hydration. Draws
 * nothing, and never loads three on the server.
 */
export const PreloadCanvas = dynamic(keep(() => import("./lobby-canvas")));

/**
 * The only door to three/R3F on `/`: run in the browser, in 3D mode. It has to
 * be the import above, inside dynamic(): any other asks for other files than
 * the preloaded ones. Not through React.lazy, which shows what it loaded 0.3 s
 * late and remembers a failed import for good; this one asks again.
 */
export const loadCanvas = () => load().then((loaded) => loaded.default);
