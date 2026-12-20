"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

type Status = "idle" | "loading" | "ready" | "error";

/** Degrees per arrow-key press and per dragged pixel. */
const KEY_STEP = 5;
const DRAG_SPEED = 0.15;
const MAX_LAT = 85;
const FOV = 75;
const RADIUS = 500;

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Static equirectangular preview plus a "View 360°" button. Only a click loads
 * three.js (dynamic import) and builds the sphere inside a native <dialog>,
 * which gives us the focus trap, Esc-to-close and the inert page behind it.
 *
 * Interaction: drag / swipe or arrow keys rotate. The scene renders on demand
 * (one frame per input event or resize), never in a continuous loop, and there
 * is no auto-rotation, so prefers-reduced-motion is respected by construction.
 * Closing the dialog disposes the renderer, geometry, material and texture.
 */
export function PanoramaViewer({ src, alt }: { src: string; alt: string }) {
  const t = useTranslations("Car.panorama");
  const instructionsId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [webglMissing, setWebglMissing] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  function onOpenClick() {
    if (!hasWebGL()) {
      setWebglMissing(true);
      return;
    }
    setOpen(true);
  }

  // Show the dialog once it is open, and hand focus to the viewport so the
  // arrow keys work straight away.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    viewportRef.current?.focus();
  }, [open]);

  // Build the scene while the dialog is open; the cleanup runs on close and on
  // unmount and releases everything the scene allocated.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!open || !viewport) return;

    let cancelled = false;
    let teardown: (() => void) | undefined;
    const events = new AbortController();
    setStatus("loading");

    void (async () => {
      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch {
        if (!cancelled) setStatus("error");
        return;
      }
      if (cancelled) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true });
      } catch {
        setStatus("error");
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const canvas = renderer.domElement;
      canvas.style.cssText =
        "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
      viewport.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, RADIUS * 2.2);
      // Flip the sphere inside out so the image reads correctly from inside.
      const geometry = new THREE.SphereGeometry(RADIUS, 60, 40);
      geometry.scale(-1, 1, 1);
      const material = new THREE.MeshBasicMaterial();
      scene.add(new THREE.Mesh(geometry, material));
      let texture: InstanceType<typeof THREE.Texture> | undefined;

      let lon = 0;
      let lat = 0;
      let frame = 0;

      const render = () => {
        frame = 0;
        lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
        const phi = THREE.MathUtils.degToRad(90 - lat);
        const theta = THREE.MathUtils.degToRad(lon);
        camera.lookAt(
          RADIUS * Math.sin(phi) * Math.cos(theta),
          RADIUS * Math.cos(phi),
          RADIUS * Math.sin(phi) * Math.sin(theta),
        );
        renderer.render(scene, camera);
      };
      // Coalesce any number of input events into a single frame.
      const requestRender = () => {
        if (!frame) frame = requestAnimationFrame(render);
      };

      const resize = () => {
        const { clientWidth: w, clientHeight: h } = viewport;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        requestRender();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(viewport);
      resize();

      const { signal } = events;
      let drag: { x: number; y: number } | null = null;
      canvas.addEventListener(
        "pointerdown",
        (e) => {
          drag = { x: e.clientX, y: e.clientY };
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = "grabbing";
        },
        { signal },
      );
      canvas.addEventListener(
        "pointermove",
        (e) => {
          if (!drag) return;
          lon -= (e.clientX - drag.x) * DRAG_SPEED;
          lat += (e.clientY - drag.y) * DRAG_SPEED;
          drag = { x: e.clientX, y: e.clientY };
          requestRender();
        },
        { signal },
      );
      const endDrag = () => {
        drag = null;
        canvas.style.cursor = "grab";
      };
      canvas.addEventListener("pointerup", endDrag, { signal });
      canvas.addEventListener("pointercancel", endDrag, { signal });

      viewport.addEventListener(
        "keydown",
        (e) => {
          const move: Record<string, [number, number]> = {
            ArrowLeft: [-KEY_STEP, 0],
            ArrowRight: [KEY_STEP, 0],
            ArrowUp: [0, KEY_STEP],
            ArrowDown: [0, -KEY_STEP],
          };
          const delta = move[e.key];
          if (!delta) return;
          e.preventDefault();
          lon += delta[0];
          lat += delta[1];
          requestRender();
        },
        { signal },
      );

      // The loader sends `Origin` so Storage's CORS headers allow the texture
      // to be uploaded to WebGL.
      const loader = new THREE.TextureLoader().setCrossOrigin("anonymous");
      loader.load(
        src,
        (loaded) => {
          if (cancelled) {
            loaded.dispose();
            return;
          }
          texture = loaded;
          texture.colorSpace = THREE.SRGBColorSpace;
          material.map = texture;
          material.needsUpdate = true;
          setStatus("ready");
          requestRender();
        },
        undefined,
        () => {
          if (!cancelled) setStatus("error");
        },
      );

      teardown = () => {
        if (frame) cancelAnimationFrame(frame);
        observer.disconnect();
        texture?.dispose();
        material.dispose();
        geometry.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    })();

    return () => {
      cancelled = true;
      events.abort();
      teardown?.();
      setStatus("idle");
    };
  }, [open, src]);

  // Tear the scene down as soon as the dialog starts to close. Esc fires
  // `cancel` (the dialog is still modal, so focus is restored by `close`),
  // everything else ends in `close`.
  function onClose() {
    setOpen(false);
    openerRef.current?.focus();
  }

  function onCloseButton() {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative overflow-hidden rounded-xl">
        <Image
          src={src}
          alt={alt}
          width={1280}
          height={640}
          unoptimized
          className="aspect-[2/1] w-full object-cover"
        />
        <button
          ref={openerRef}
          type="button"
          onClick={onOpenClick}
          className="bg-background/90 text-foreground focus-visible:ring-ring absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border px-5 py-2.5 font-medium shadow focus-visible:ring-2 focus-visible:outline-none"
        >
          {t("view")}
        </button>
      </div>
      {webglMissing ? (
        <p role="status" className="text-muted-foreground text-sm">
          {t("unavailable")}
        </p>
      ) : null}

      <dialog
        ref={dialogRef}
        aria-label={alt}
        onCancel={() => setOpen(false)}
        onClose={onClose}
        className="bg-background text-foreground m-auto w-[min(94vw,72rem)] rounded-xl p-0 backdrop:bg-black/70"
      >
        {open ? (
          <div className="flex flex-col gap-3 p-4">
            <div
              ref={viewportRef}
              role="application"
              aria-label={alt}
              aria-describedby={instructionsId}
              tabIndex={0}
              className="focus-visible:ring-ring bg-muted relative aspect-[2/1] max-h-[70vh] w-full overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:outline-none"
            >
              {status === "loading" ? (
                <p
                  role="status"
                  className="bg-muted text-muted-foreground absolute inset-0 flex items-center justify-center text-sm"
                >
                  {t("loading")}
                </p>
              ) : null}
              {status === "error" ? (
                <p
                  role="alert"
                  className="bg-muted text-muted-foreground absolute inset-0 flex items-center justify-center p-4 text-center text-sm"
                >
                  {t("error")}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p id={instructionsId} className="text-muted-foreground">
                {t("instructions")}
              </p>
              <button
                type="button"
                onClick={onCloseButton}
                className="rounded-lg border px-3 py-1.5"
              >
                {t("close")}
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
