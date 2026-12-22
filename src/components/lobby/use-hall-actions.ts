"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";
import type { StoreApi } from "zustand/vanilla";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  carViewPose,
  lobbyOverviewPose,
  type CarFrame,
} from "@/lib/lobby/camera";
import { readLobbyState } from "@/lib/lobby/history";
import { stepFocus } from "@/lib/lobby/nav";
import {
  anchorRouterToHall,
  isPlainLinkClickTo,
  useHallUrlGuard,
  writeHallEntry,
} from "./hall-url";
import { carButtonId, LOBBY_HALL_ID } from "./ids";
import { useLobbyStore, type LobbyState } from "./lobby-store";
import { usePrefersReducedMotion } from "./use-reduced-motion";

/** Metres one press of + or − moves the camera. */
const DOLLY_STEP = 1.5;

/** The car's page, e.g. /cars/<slug> (vi, no prefix) or /en/cars/<slug>. */
function carPath(slug: string, locale: Locale): string {
  return getPathname({ href: `/cars/${slug}`, locale });
}

/** The hall's own path: / (vi) or /en. */
function hallPath(locale: Locale): string {
  return getPathname({ href: "/", locale });
}

/** The room the camera has for a car; `open`: with the car's panel over it. */
export function carFrame(open: boolean): CarFrame {
  const hall = document.getElementById(LOBBY_HALL_ID);
  const width = hall?.clientWidth || innerWidth;
  const height = hall?.clientHeight || innerHeight;
  // The panel (see car-panel.tsx) is a sheet under 768 px, else 380 px wide.
  const sheet = open && innerWidth < 768;
  const inset = Math.max(40, (width - 1360) / 2 + 40);
  return {
    aspect: width / height,
    sheet,
    covered: open && !sheet ? (380 + inset) / width : 0,
  };
}

/** Opens `slug`: focus, selection and the camera flight. False for an unknown car. */
function showCar(
  store: StoreApi<LobbyState>,
  slug: string,
  smooth: boolean,
): boolean {
  const s = store.getState();
  const index = s.cars.findIndex((c) => c.slug === slug);
  const car = s.cars[index];
  if (!car) return false;
  s.focus(index);
  s.select(slug);
  s.flyTo(carViewPose(car.slot, carFrame(true)), smooth);
  return true;
}

/**
 * Closes the open car: no selection, camera back to the overview, and focus
 * on that car's button in the keyboard list (the panel's focus leaves with it).
 */
function showHall(store: StoreApi<LobbyState>, smooth: boolean) {
  const s = store.getState();
  const closed = s.selectedSlug;
  s.select(null);
  s.flyTo(lobbyOverviewPose(s.cars.map((c) => c.slot)), smooth);
  if (closed !== null) document.getElementById(carButtonId(closed))?.focus();
}

/**
 * What the hall's keys, buttons, list and clicks on cars do. Every move goes
 * through the store (focus/select) and its camera rig (flyTo/dolly), which the
 * Canvas registers once it has loaded; before that only the state changes.
 *
 * Opening a car pushes its page's URL with the History API (the canvas stays;
 * a reload or shared link gets the real detail page); switching car while one
 * is open replaces that entry, so Back always returns to the hall. The
 * router's own URL stays the hall's (see hall-url.ts).
 */
export function useHallActions() {
  const store = useLobbyStore();
  const locale = useLocale() as Locale;
  const reduced = usePrefersReducedMotion();
  const smooth = !reduced;

  function openCar(slug: string) {
    const wasOpen = store.getState().selectedSlug !== null;
    if (!showCar(store, slug, smooth)) return;
    writeHallEntry(wasOpen ? "replace" : "push", slug, carPath(slug, locale));
  }

  return {
    openCar,
    step(dir: 1 | -1) {
      const s = store.getState();
      const index = stepFocus(
        s.cars.map((c) => c.slot),
        s.focusedIndex,
        dir,
      );
      const car = s.cars[index];
      if (!car) return;
      // An open car follows the visitor to the next one (and its URL with it).
      if (s.selectedSlug !== null) return openCar(car.slug);
      s.focus(index);
      s.flyTo(carViewPose(car.slot, carFrame(false)), smooth);
    },
    open() {
      const s = store.getState();
      const car = s.cars[s.focusedIndex];
      if (car) openCar(car.slug);
    },
    /** "‹ Back to the hall" and Esc. */
    close() {
      if (store.getState().selectedSlug === null) {
        showHall(store, smooth);
        return;
      }
      // Our own entry: going back is what the browser's Back would do, and
      // the popstate listener closes the panel.
      if (readLobbyState(history.state)?.slug) {
        history.back();
        return;
      }
      // Closed first, so the URL guard lets the hall's path through.
      showHall(store, smooth);
      writeHallEntry("replace", null, hallPath(locale));
    },
    dolly(dir: 1 | -1) {
      store.getState().dolly(dir * DOLLY_STEP, smooth);
    },
  };
}

/**
 * Keeps the hall in step with Back/Forward: an entry of the lobby with a car
 * opens it, any other entry closes the open car. A link to the hall (the
 * header's logo) closes it too. Also installs the URL guard that keeps router
 * refreshes on the hall while a car is open.
 */
export function useLobbyHistorySync() {
  const store = useLobbyStore();
  const locale = useLocale() as Locale;
  const reduced = usePrefersReducedMotion();
  const hall = hallPath(locale);

  useHallUrlGuard(store, hall, (slug) => carPath(slug, locale));

  useEffect(() => {
    function onPopState(e: PopStateEvent) {
      const slug = readLobbyState(e.state)?.slug;
      if (slug && showCar(store, slug, !reduced)) {
        // The router followed the entry's URL (the car's): send it back.
        anchorRouterToHall(slug, hall);
        return;
      }
      if (store.getState().selectedSlug !== null) showHall(store, !reduced);
    }
    addEventListener("popstate", onPopState);
    return () => removeEventListener("popstate", onPopState);
  }, [store, reduced, hall]);

  // The guard cannot tell a link's push to the hall from a refresh's, and would
  // keep the car. So close the car before the router sees the click (capture):
  // its push then finds the hall's own entry.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (store.getState().selectedSlug === null) return;
      if (!isPlainLinkClickTo(e, hall)) return;
      // Closed first, so the URL guard lets the hall's path through.
      showHall(store, !reduced);
      writeHallEntry("replace", null, hall);
    }
    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, [store, reduced, hall]);
}
