"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { carViewPose, lobbyOverviewPose } from "@/lib/lobby/camera";
import { isTypingTarget, readSwipe, stepFocus } from "@/lib/lobby/nav";
import type { Mode } from "@/lib/lobby/types";
import { LOBBY_KEYS_ID } from "./ids";
import { useLobby, useLobbyStore } from "./lobby-store";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/** Metres one press of + or − moves the camera. */
const DOLLY_STEP = 1.5;

/**
 * What the hall's keys, buttons and swipes do. Every move goes through the
 * store (focus/select) and its camera rig (flyTo/dolly), which the Canvas
 * registers once it has loaded; before that only the focus changes.
 */
function useHallActions() {
  const store = useLobbyStore();
  const reduced = usePrefersReducedMotion();
  const smooth = !reduced;

  return {
    step(dir: 1 | -1) {
      const s = store.getState();
      const index = stepFocus(
        s.cars.map((c) => c.slot),
        s.focusedIndex,
        dir,
      );
      const car = s.cars[index];
      if (!car) return;
      s.focus(index);
      // An open car follows the visitor to the next one.
      if (s.selectedSlug !== null) s.select(car.slug);
      s.flyTo(carViewPose(car.slot), smooth);
    },
    open() {
      const s = store.getState();
      const car = s.cars[s.focusedIndex];
      if (!car) return;
      s.select(car.slug);
      s.flyTo(carViewPose(car.slot), smooth);
    },
    overview() {
      const s = store.getState();
      s.select(null);
      s.flyTo(lobbyOverviewPose(s.cars.map((c) => c.slot)), smooth);
    },
    dolly(dir: 1 | -1) {
      store.getState().dolly(dir * DOLLY_STEP, smooth);
    },
  };
}

type Gesture = {
  id: number;
  x: number;
  y: number;
  t: number;
  pointers: number;
};

/**
 * The lobby's wrapper around the canvas and its controls. In 3D it is the
 * keyboard-focusable "3D showroom hall" group: ← → switch cars, Enter opens
 * the focused one, Esc goes back to the overview, + − dolly, and a quick
 * horizontal one-finger swipe switches cars on touch screens. In 2D it adds
 * no box of its own (display: contents), so the controls keep their place
 * and focus when the mode changes.
 */
export function LobbyHall({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Lobby");
  const actions = useHallActions();
  const focusedSlug = useLobby((s) => s.cars[s.focusedIndex]?.slug ?? "");
  const moving = useLobby((s) => s.cameraMoving);
  const touches = useRef(new Set<number>());
  const gesture = useRef<Gesture | null>(null);

  if (!active) return <div className="contents">{children}</div>;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (isTypingTarget(e.target)) return;
    switch (e.key) {
      case "ArrowRight":
        actions.step(1);
        break;
      case "ArrowLeft":
        actions.step(-1);
        break;
      case "Escape":
        actions.overview();
        break;
      case "+":
      case "=":
        actions.dolly(1);
        break;
      case "-":
        actions.dolly(-1);
        break;
      case "Enter":
        // Enter on a button inside the hall presses that button instead.
        if (e.target !== e.currentTarget) return;
        actions.open();
        break;
      default:
        return;
    }
    e.preventDefault();
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "touch") return;
    // A new first finger means no other finger is down: forget any touch
    // whose pointerup never arrived, or it would block every later swipe.
    if (e.isPrimary) touches.current.clear();
    touches.current.add(e.pointerId);
    const onControl = (e.target as Element).closest?.("a, button");
    if (touches.current.size === 1 && !onControl) {
      gesture.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: e.timeStamp,
        pointers: 1,
      };
    } else if (gesture.current) {
      // A second finger makes it a pinch or a pan, never a swipe.
      gesture.current.pointers = touches.current.size;
    }
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "touch") return;
    touches.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    const dir = readSwipe({
      dx: e.clientX - g.x,
      dy: e.clientY - g.y,
      ms: e.timeStamp - g.t,
      pointers: g.pointers,
    });
    if (dir !== 0) actions.step(dir);
  }

  function onPointerCancel(e: PointerEvent<HTMLDivElement>) {
    touches.current.delete(e.pointerId);
    if (gesture.current?.id === e.pointerId) gesture.current = null;
  }

  return (
    <div
      role="group"
      aria-label={t("hall")}
      aria-describedby={LOBBY_KEYS_ID}
      tabIndex={0}
      data-focused-slug={focusedSlug}
      data-camera-moving={moving ? "true" : "false"}
      className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-inset"
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      {children}
    </div>
  );
}

/**
 * The lobby's on-screen controls: the 3D/2D switch and "Find a car" in both
 * modes; in 3D also ‹ › to switch cars and the key help the hall points to.
 */
export function LobbyControls() {
  const t = useTranslations("Lobby");
  const mode = useLobby((s) => s.mode);
  const reason = useLobby((s) => s.modeReason);
  const setMode = useLobby((s) => s.setMode);
  const actions = useHallActions();

  const webgl2 = reason !== "no-webgl2";
  const other: Mode = mode === "3d" ? "2d" : "3d";

  return (
    <>
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <Link
          href="/cars"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Search aria-hidden="true" />
          {t("search")}
        </Link>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!webgl2}
          onClick={() => setMode(other, "user")}
        >
          {other === "2d" ? t("mode2d") : t("mode3d")}
        </Button>
      </div>

      {mode === "3d" ? (
        // Click-through strip, so the canvas behind it can still be dragged.
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 mx-auto flex w-full max-w-5xl flex-col items-center gap-2 px-6 text-white">
          <div className="pointer-events-auto flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="icon-lg"
              aria-label={t("prev")}
              onClick={() => actions.step(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon-lg"
              aria-label={t("next")}
              onClick={() => actions.step(1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <p id={LOBBY_KEYS_ID} className="text-center text-xs text-white/80">
            {t("keys")}
          </p>
        </div>
      ) : null}
    </>
  );
}
