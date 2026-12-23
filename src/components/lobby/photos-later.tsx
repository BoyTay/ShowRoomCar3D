"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const never = () => () => {};

/**
 * Holds back the photos inside until React has started. They are below the
 * first screen, yet close enough for the browser to fetch them at once, ahead
 * of the code the first screen waits for. Only for the HTML the visit begins
 * with: after a click in the page they are there right away. The rule in
 * globals.css lets go by itself if the scripts never come.
 */
export function PhotosLater({ children }: { children: ReactNode }) {
  const starting = useSyncExternalStore(
    never,
    () => false,
    () => true,
  );
  return <div data-photos-later={starting || undefined}>{children}</div>;
}
