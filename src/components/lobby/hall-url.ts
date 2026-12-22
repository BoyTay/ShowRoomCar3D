"use client";

import { useEffect } from "react";
import type { StoreApi } from "zustand/vanilla";
import {
  carHistoryState,
  readLobbyState,
  type LobbyHistoryState,
} from "@/lib/lobby/history";
import type { LobbyState } from "./lobby-store";

/*
 * How the hall keeps its URL in step with the open car without the router
 * ever rendering the car's page over it.
 *
 * Next.js integrates `history.pushState`/`replaceState` with its router: the
 * pushed URL becomes the router's canonical URL, and every later `refresh()`
 * (a currency change, a favourite, any Server Action) fetches that URL. With a
 * car open that is `/cars/<slug>`, whose page would replace the hall. So the
 * router's URL stays the hall's own path while the address bar shows the car:
 *
 * - The hall writes its entries with the router's internal keys copied in.
 *   The router treats such a write as its own and leaves its URL alone (the
 *   patched methods in next/dist/client/components/app-router.js skip any
 *   state carrying `__NA`).
 * - When the router itself writes the current car entry at the hall's path
 *   (it does after every refresh), the write gets the car's URL and the
 *   lobby's state instead.
 * - When the router's URL did move to a car (Back/Forward onto a car entry,
 *   or the hall mounting on one), `anchorRouterToHall` moves it back.
 *
 * This relies on Next.js internals (`__NA` and the patched history methods):
 * the history tests in e2e/lobby.spec.ts are the canary for any Next upgrade.
 */

type HistoryMethod = History["pushState"];

/** The router's keys in the current entry (`__NA` and its tree). */
function routerKeys(): Record<string, unknown> {
  const state: unknown = history.state;
  return typeof state === "object" && state !== null
    ? (state as Record<string, unknown>)
    : {};
}

/** Pushes or replaces a lobby entry without moving the router's URL. */
export function writeHallEntry(
  mode: "push" | "replace",
  slug: string | null,
  url: string,
) {
  const data = { ...routerKeys(), ...carHistoryState(slug) };
  if (mode === "push") history.pushState(data, "", url);
  else history.replaceState(data, "", url);
}

/**
 * Points the router back at the hall's path. The address bar shows the
 * hall's path until the router writes the entry again, which the guard turns
 * back into the car's URL.
 */
export function anchorRouterToHall(slug: string, hallPath: string) {
  // No router keys: the router restores this URL as its own.
  const data: LobbyHistoryState = carHistoryState(slug);
  history.replaceState(data, "", hallPath);
}

/**
 * True for a click the router will turn into a navigation to `path`: a plain
 * click on a same-origin link. Ctrl, Cmd, Shift, Alt and middle clicks, new
 * tabs and downloads belong to the browser.
 */
export function isPlainLinkClickTo(e: MouseEvent, path: string): boolean {
  if (e.defaultPrevented || e.button !== 0) return false;
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return false;
  const link = e.target instanceof Element ? e.target.closest("a") : null;
  if (!(link instanceof HTMLAnchorElement) || !link.hasAttribute("href"))
    return false;
  if (link.hasAttribute("download")) return false;
  if (link.target !== "" && link.target !== "_self") return false;
  return link.origin === location.origin && link.pathname === path;
}

function isRouterWrite(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { __NA?: unknown }).__NA === true
  );
}

function pathOf(url: string | URL | null | undefined): string | null {
  if (url == null) return null;
  return new URL(url, location.href).pathname;
}

/**
 * While the hall is mounted and the current entry is an open car's: a router
 * write of that entry at the hall's path keeps the car's URL and the lobby's
 * state. A refresh after a Server Action arrives as a push (the router sees
 * the address bar differ from its URL), so a push is turned into that replace
 * too and no entry is added.
 */
export function useHallUrlGuard(
  store: StoreApi<LobbyState>,
  hallPath: string,
  carPath: (slug: string) => string,
) {
  useEffect(() => {
    const replace: HistoryMethod = history.replaceState;
    const push: HistoryMethod = history.pushState;

    /** The open car, when this write is the router redrawing its entry. */
    function carToKeep(data: unknown, url: string | URL | null | undefined) {
      const slug = store.getState().selectedSlug;
      if (slug === null || !isRouterWrite(data)) return null;
      if (pathOf(url) !== hallPath) return null;
      // Back/Forward onto another entry: that entry decides, not the panel.
      if (readLobbyState(history.state)?.slug !== slug) return null;
      return slug;
    }

    function keepCar(data: unknown, unused: string, slug: string) {
      const kept = { ...(data as object), ...carHistoryState(slug) };
      replace.call(history, kept, unused, carPath(slug));
    }

    const guardedReplace: HistoryMethod = function (data, unused, url) {
      const slug = carToKeep(data, url);
      if (slug !== null) return keepCar(data, unused, slug);
      return replace.call(history, data, unused, url);
    };
    const guardedPush: HistoryMethod = function (data, unused, url) {
      const slug = carToKeep(data, url);
      if (slug !== null) return keepCar(data, unused, slug);
      return push.call(history, data, unused, url);
    };

    history.replaceState = guardedReplace;
    history.pushState = guardedPush;

    // Mounted on a car entry (Back from its detail page): the router's URL is
    // the car's; point it back at the hall.
    const open = store.getState().selectedSlug;
    if (open !== null) anchorRouterToHall(open, hallPath);

    return () => {
      // Only undo our own patch; anything installed later stays.
      if (history.replaceState === guardedReplace)
        history.replaceState = replace;
      if (history.pushState === guardedPush) history.pushState = push;
    };
    // Installed once per hall; carPath only formats a URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, hallPath]);
}
