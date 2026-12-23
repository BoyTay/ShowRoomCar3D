"use client";

import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

type Toast = { text: string; error?: boolean; undo?: () => void };

/** Long enough to read the line and reach the button. */
const STAYS = 8000;

const Say = createContext<(toast: Toast) => void>(() => {});

/** Shows a short message at the foot of the page, one at a time. */
export const useToast = () => useContext(Say);

/** Holds the message; in the layout, so it outlives the row that sent it. */
export function Toaster({ children }: { children: ReactNode }) {
  const t = useTranslations("Admin");
  const [toast, setToast] = useState<Toast | null>(null);
  const [held, setHeld] = useState(false);
  const say = useCallback((next: Toast) => setToast(next), []);

  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => setToast(null), STAYS);
    return () => clearTimeout(timer);
  }, [toast, held]);

  return (
    <Say value={say}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(1.5rem+var(--savebar,0rem))] z-50 flex justify-center"
      >
        {toast ? (
          <div
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className="dark bg-card text-foreground animate-in fade-in slide-in-from-bottom-2 pointer-events-auto flex min-h-12 max-w-xl items-center gap-3 rounded-lg px-4 text-[0.9375rem] duration-200"
          >
            {toast.error ? (
              <IconAlertTriangle
                aria-hidden="true"
                className="text-warning size-5 shrink-0"
              />
            ) : (
              <IconCheck
                aria-hidden="true"
                className="text-success size-5 shrink-0"
              />
            )}
            <span className="py-3">{toast.text}</span>
            {toast.undo ? (
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  setHeld(false);
                  toast.undo?.();
                }}
                className="text-selected min-h-11 cursor-pointer px-2 font-semibold whitespace-nowrap underline underline-offset-4"
              >
                {t("undo")}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Say>
  );
}
