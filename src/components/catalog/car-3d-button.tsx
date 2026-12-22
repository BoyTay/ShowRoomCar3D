"use client";

import { Box, X } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useId, useRef, useState } from "react";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { Button } from "@/components/ui/button";
import type { LoadStatus } from "@/lib/lobby/types";

/**
 * The only door to three/R3F on this page: requested when the dialog opens.
 * Made anew after a failure, because React.lazy (inside next/dynamic)
 * remembers a failed import for good, while a new import() asks again.
 */
const newCarStage = () =>
  dynamic(() => import("@/components/three/car-stage"), { ssr: false });

type Props = {
  /** Absolute URL of the car's GLB (built with publicAssetUrl). */
  glbUrl: string;
  /** Car name, the dialog's accessible name. */
  name: string;
  /** Button text; "Xem 3D" / "View in 3D" by default. */
  label?: string;
};

/**
 * "View in 3D" button opening the single-car viewer in a native modal
 * <dialog> (the browser gives the focus trap, Esc and the inert page). The
 * viewer mounts only while the dialog is open: closing it unmounts the stage,
 * which aborts a download and disposes the model, and focus returns here.
 */
export function Car3dButton({ glbUrl, name, label }: Props) {
  const t = useTranslations("Car");
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<LoadStatus>("idle");
  const [CarStage, setCarStage] = useState(newCarStage);

  function show() {
    setStatus("loading");
    setOpen(true);
    dialogRef.current?.showModal();
  }

  // Fires for Esc, the close button and backdrop clicks alike.
  function onClose() {
    setOpen(false);
    setStatus("idle");
    openerRef.current?.focus();
  }

  // The viewer's chunk did not load, or the viewer threw: say so in the dialog
  // and have a fresh viewer ready for the next time it opens.
  function onStageError(error: unknown) {
    console.error("car stage: viewer failed", error);
    setStatus("error");
    setCarStage(newCarStage);
  }

  const onStatusChange = useCallback((s: LoadStatus) => setStatus(s), []);

  return (
    <>
      <Button
        ref={openerRef}
        type="button"
        variant="outline"
        size="lg"
        onClick={show}
        aria-haspopup="dialog"
      >
        <Box aria-hidden />
        {label ?? t("view3d")}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        data-stage-load={status}
        onClose={onClose}
        onClick={(e) => {
          // A click on the backdrop targets the <dialog> element itself.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="bg-background text-foreground m-auto w-[min(94vw,72rem)] rounded-xl p-0 backdrop:bg-black/70"
      >
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {name}
          </h2>
          <Button
            type="button"
            variant="ghost"
            onClick={() => dialogRef.current?.close()}
          >
            <X aria-hidden />
            {t("close3d")}
          </Button>
        </div>
        <div className="relative h-[min(70vh,40rem)] bg-black">
          {open ? (
            // Closing the dialog unmounts the boundary: opening it tries again.
            <FallbackBoundary
              fallback={
                <p
                  role="status"
                  className="absolute inset-x-0 bottom-3 text-center text-sm text-white"
                >
                  {t("modelError")}
                </p>
              }
              onError={onStageError}
            >
              <CarStage
                glbUrl={glbUrl}
                name={name}
                onStatusChange={onStatusChange}
              />
            </FallbackBoundary>
          ) : null}
        </div>
      </dialog>
    </>
  );
}
