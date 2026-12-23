"use client";

import {
  IconChevronLeft,
  IconChevronRight,
  IconFocusCentered,
  IconSearch,
} from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { brandsOf } from "@/lib/lobby/brands";
import { isTypingTarget, readSwipe } from "@/lib/lobby/nav";
import type { Mode } from "@/lib/lobby/types";
import { floorOfView } from "@/lib/lobby/view";
import { LOBBY_HALL_ID, LOBBY_KEYS_ID } from "./ids";
import { cn } from "@/lib/utils";
import { LobbyCarList } from "./lobby-car-list";
import { useLobby, useLobbyStore } from "./lobby-store";
import { SoundButton } from "./sound-button";
import { useHallActions } from "./use-hall-actions";

type Gesture = {
  id: number;
  x: number;
  y: number;
  t: number;
  pointers: number;
};

/**
 * The lobby's wrapper around the canvas and its controls. In 3D it is the
 * keyboard-focusable "3D showroom hall" group: ← → switch cars, with Shift they
 * turn the view, Enter opens the focused car, Esc closes it (or goes back to
 * where everyone came in), + − zoom, and at a car a quick horizontal one-finger
 * swipe switches cars on touch screens.
 * In 2D it adds no box of its own (display: contents), so the controls keep
 * their place and focus when the mode changes.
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
  const store = useLobbyStore();
  const focusedSlug = useLobby((s) => s.cars[s.focusedIndex]?.slug ?? "");
  const moving = useLobby((s) => s.cameraMoving);
  const touches = useRef(new Set<number>());
  const gesture = useRef<Gesture | null>(null);

  if (!active) return <div className="contents">{children}</div>;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    // The paints are radio buttons: the arrows are theirs, Escape is not.
    const radio = (e.target as HTMLInputElement).type === "radio";
    if (isTypingTarget(e.target) && !(radio && e.key === "Escape")) return;
    switch (e.key) {
      case "ArrowRight":
        if (e.shiftKey) actions.turn(1);
        else actions.step(1);
        break;
      case "ArrowLeft":
        if (e.shiftKey) actions.turn(-1);
        else actions.step(-1);
        break;
      case "Escape":
        actions.close();
        break;
      case "+":
      case "=":
        actions.zoom(1);
        break;
      case "-":
        actions.zoom(-1);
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
    // Controls and the info panel are not swipe surfaces.
    const onControl = (e.target as Element).closest?.(
      "a, button, select, [role=dialog]",
    );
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
    // In the middle of a floor a finger only turns the view.
    if (!("car" in store.getState().view)) return;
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
      id={LOBBY_HALL_ID}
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

/** One brand's cars or all of them; nothing to choose in a hall of one brand. */
function BrandFilter() {
  const t = useTranslations("Lobby");
  const cars = useLobby((s) => s.cars);
  const brand = useLobby((s) => s.brand);
  const actions = useHallActions();
  const brands = brandsOf(cars);
  if (brands.length < 2) return null;
  return (
    <select
      aria-label={t("brandFilter")}
      value={brand ?? ""}
      onChange={(e) => actions.filterBrand(e.currentTarget.value || null)}
      className="border-foreground/25 bg-scene text-foreground hover:border-foreground focus-visible:ring-ring h-11 max-w-36 min-w-0 cursor-pointer rounded-lg border px-2.5 text-[0.9375rem] font-medium transition-colors outline-none focus-visible:ring-2 md:max-w-48 lg:h-10"
    >
      <option value="">{t("allBrands")}</option>
      {brands.map((name) => (
        <option key={name}>{name}</option>
      ))}
    </select>
  );
}

/**
 * The lobby's on-screen controls: the 3D/2D switch and "Find a car" in both
 * modes; in 3D also the brand filter, the sound, a bar at the foot with the floors, the way back to the
 * first view, ‹ › and the cars, and the key help the hall points to.
 */
export function LobbyControls() {
  const t = useTranslations("Lobby");
  const mode = useLobby((s) => s.mode);
  const reason = useLobby((s) => s.modeReason);
  const setMode = useLobby((s) => s.setMode);
  const floor = useLobby((s) => floorOfView(s.view));
  const open = useLobby((s) => s.selectedSlug !== null);
  const actions = useHallActions();

  const webgl2 = reason !== "no-webgl2";
  const other: Mode = mode === "3d" ? "2d" : "3d";

  return (
    <>
      <div className="absolute top-4 right-5 z-10 flex items-center gap-2 lg:right-[max(2.5rem,calc(50%-40rem))]">
        <Link
          href="/cars"
          className={buttonVariants({
            variant: "scene",
            // Phones have it in the header.
            className: "max-lg:hidden",
          })}
        >
          <IconSearch aria-hidden="true" />
          {t("search")}
        </Link>
        {mode === "3d" ? (
          <>
            <BrandFilter />
            <SoundButton />
          </>
        ) : null}
        <Button
          type="button"
          variant="scene"
          disabled={!webgl2}
          onClick={() => setMode(other, "user")}
        >
          {other === "2d" ? t("mode2d") : t("mode3d")}
        </Button>
      </div>

      {mode === "3d" ? (
        // Click-through strip, so the canvas behind it can still be dragged.
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto flex w-full max-w-[85rem] flex-col gap-2 px-5 pb-4 text-white lg:px-10",
            // Beside the open car's panel, not under it.
            open && "md:pr-[27.75rem] lg:pr-[27.75rem]",
          )}
        >
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={t("floors")}
              className="pointer-events-auto flex rounded-lg border border-white/25 bg-black/55 p-0.5"
            >
              {([1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={floor === n}
                  className="aria-pressed:bg-selected aria-pressed:text-selected-foreground h-11 rounded-md px-3.5 text-left text-[0.9375rem] leading-tight font-medium text-white transition-colors outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"
                  onClick={() => actions.toFloor(n)}
                >
                  {t(`floor${n}`)}
                  <span className="sr-only">, </span>
                  <span className="block text-xs font-normal opacity-90 max-md:sr-only">
                    {t(`collection${n}`)}
                  </span>
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="scene"
              size="icon-lg"
              className="pointer-events-auto mr-auto"
              aria-label={t("home")}
              title={t("home")}
              onClick={() => actions.toFloor(1)}
            >
              <IconFocusCentered aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="scene"
              size="icon-lg"
              className="pointer-events-auto"
              aria-label={t("prev")}
              onClick={() => actions.step(-1)}
            >
              <IconChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="scene"
              size="icon-lg"
              className="pointer-events-auto"
              aria-label={t("next")}
              onClick={() => actions.step(1)}
            >
              <IconChevronRight aria-hidden="true" />
            </Button>
          </div>
          <LobbyCarList />
          <p
            id={LOBBY_KEYS_ID}
            className="text-center text-xs text-white/80 max-lg:sr-only pointer-coarse:sr-only"
          >
            {t("keys")}
          </p>
        </div>
      ) : null}
    </>
  );
}
