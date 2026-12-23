"use client";

import { useLocale } from "next-intl";
import { useEffect } from "react";
import type { StoreApi } from "zustand/vanilla";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { readLobbyState } from "@/lib/lobby/history";
import { ofBrand } from "@/lib/lobby/brands";
import { stepFocus } from "@/lib/lobby/nav";
import { bySight, floorOf, type Floor } from "@/lib/lobby/spots";
import { floorOfView, type CarFrame } from "@/lib/lobby/view";
import {
  anchorRouterToHall,
  isPlainLinkClickTo,
  useHallUrlGuard,
  writeHallEntry,
} from "./hall-url";
import { carButtonId, LOBBY_HALL_ID } from "./ids";
import { useLobbyStore, type LobbyState } from "./lobby-store";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";

/** Where to stand once Back has closed the open car; null: on its floor. */
let closeTo: Floor | null = null;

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

/** Pixels of dragging that one press of Shift + an arrow stands for: 30 degrees. */
const TURN_STEP = 116;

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
  // The visitor asked for this very car: the filter must not hide it.
  if (!ofBrand(car, s.brand)) s.filter(null);
  s.focus(index);
  s.select(slug);
  s.go({ car: car.spot, open: true }, smooth);
  return true;
}

/**
 * Closes the open car, if any: no selection, camera to the first view of the
 * floor, and focus on that car's button in the list (the panel's focus leaves
 * with it). The arrow keys go on from a car of that floor.
 */
function showHall(
  store: StoreApi<LobbyState>,
  smooth: boolean,
  floor = closeTo ?? floorOfView(store.getState().view),
) {
  closeTo = null;
  const s = store.getState();
  const closed = s.selectedSlug;
  s.select(null);
  const focused = s.cars[s.focusedIndex];
  if (focused && floorOf(focused.slot) !== floor) {
    const here = s.cars.filter(
      (c) => floorOf(c.slot) === floor && ofBrand(c, s.brand),
    );
    const first = bySight(here)[0];
    if (first) s.focus(s.cars.indexOf(first));
  }
  s.go({ floor }, smooth);
  if (closed !== null) document.getElementById(carButtonId(closed))?.focus();
}

/**
 * What the hall's keys, buttons, list and clicks on cars do. Every move goes
 * through the store (focus/select) and its camera rig, which the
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

  function leaveCar(floor: Floor | null) {
    closeTo = floor;
    // Our own entry: going back is what the browser's Back would do, and
    // the popstate listener closes the panel.
    if (readLobbyState(history.state)?.slug) {
      history.back();
      return;
    }
    // Closed first, so the URL guard lets the hall's path through.
    showHall(store, smooth);
    writeHallEntry("replace", null, hallPath(locale));
  }

  return {
    openCar,
    step(dir: 1 | -1) {
      const s = store.getState();
      const shown = s.cars.filter((c) => ofBrand(c, s.brand));
      const from = s.cars[s.focusedIndex];
      const car =
        shown[
          stepFocus(
            shown.map((c) => c.slot),
            from ? shown.indexOf(from) : -1,
            dir,
          )
        ];
      if (!car) return;
      // An open car follows the visitor to the next one (and its URL with it).
      if (s.selectedSlug !== null) return openCar(car.slug);
      s.focus(s.cars.indexOf(car));
      s.go({ car: car.spot, open: false }, smooth);
    },
    /**
     * Shows one brand's cars, or all again. The visitor stays when one of them
     * is in the picture, and is taken to the first one otherwise.
     */
    filterBrand(brand: string | null) {
      const s = store.getState();
      s.filter(brand);
      if (brand === null) return;
      const mine = bySight(s.cars.filter((c) => ofBrand(c, brand)));
      const first = mine[0];
      if (!first) return;
      const open = s.cars.find((c) => c.slug === s.selectedSlug);
      if (open) {
        if (!mine.includes(open)) openCar(first.slug);
        return;
      }
      const near =
        "car" in s.view
          ? mine.find((c) => "car" in s.view && c.spot === s.view.car)
          : mine.find((c) => s.camera?.sees(c.slug));
      s.focus(s.cars.indexOf(near ?? first));
      if (!near) s.go({ car: first.spot, open: false }, smooth);
    },
    open() {
      const s = store.getState();
      const car = s.cars[s.focusedIndex];
      if (car) openCar(car.slug);
    },
    /** The panel's "Back to the hall" and Esc: with no car open, home. */
    close() {
      if (store.getState().selectedSlug === null) showHall(store, smooth, 1);
      else leaveCar(null);
    },
    /** To the first view of a floor; floor 1's is where everyone came in. */
    toFloor(floor: Floor) {
      if (store.getState().selectedSlug === null)
        showHall(store, smooth, floor);
      else leaveCar(floor);
    },
    turn(dir: 1 | -1) {
      store.getState().camera?.turn(-dir * TURN_STEP);
    },
    zoom(dir: 1 | -1) {
      store.getState().camera?.zoom(dir);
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
  // keep the car. So close the car here, before the router sees the click
  // (capture), and leave the router out: the hall is already on the page. Its
  // navigation would run a page transition, and React drops every click and key
  // while the browser takes the picture for one, up to a second over the 3D hall.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (store.getState().selectedSlug === null) return;
      if (!isPlainLinkClickTo(e, hall)) return;
      // Closed first, so the URL guard lets the hall's path through.
      showHall(store, !reduced);
      writeHallEntry("replace", null, hall);
      e.preventDefault();
      scrollTo({ top: 0 });
    }
    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, [store, reduced, hall]);
}
