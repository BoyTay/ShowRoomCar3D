"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * On phones, a bar at the foot of the screen with the price and the main
 * action, once the ones on the page (`watch` is their element's id) have
 * scrolled away above.
 */
export function BuyDock({
  watch,
  children,
}: {
  watch: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) =>
      setShown(
        !!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0,
      ),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [watch]);

  if (!shown) return null;
  return (
    <div
      data-foot=""
      className="bg-card fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t px-5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden"
    >
      {children}
    </div>
  );
}
