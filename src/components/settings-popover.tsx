"use client";

import type { ReactNode } from "react";

/** The panel under the header's settings button: a native popover, so Esc or a click outside closes it. */
export function SettingsPopover({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      popover="auto"
      role="dialog"
      aria-label={label}
      // A link in here leads to another page: close the panel with it.
      onClick={(e) => {
        if ((e.target as Element).closest("a")) e.currentTarget.hidePopover();
      }}
      className="bg-card text-foreground open:animate-drop fixed inset-auto top-[calc(var(--header-height)+0.5rem)] right-[max(2.5rem,calc(50%-40rem))] m-0 max-h-[calc(100dvh-var(--header-height)-2rem)] w-80 overflow-y-auto rounded-lg border p-5"
    >
      {children}
    </div>
  );
}
