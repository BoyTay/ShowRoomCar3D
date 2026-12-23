"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const KEY = "motion";
const LESS = "less";

const listeners = new Set<() => void>();

const device = () => matchMedia(QUERY).matches;

/** What the visitor chose in the settings. Without storage, nothing is chosen. */
function chosen(): boolean {
  try {
    return localStorage.getItem(KEY) === LESS;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void): () => void {
  const media = matchMedia(QUERY);
  media.addEventListener("change", onChange);
  addEventListener("storage", onChange);
  listeners.add(onChange);
  return () => {
    media.removeEventListener("change", onChange);
    removeEventListener("storage", onChange);
    listeners.delete(onChange);
  };
}

/** Whether to leave motion out: the device asks for it, or the settings do. */
export const prefersReducedMotion = () => device() || chosen();

// The server cannot know; assume motion is fine until the browser says.
const onServer = () => false;

/** `prefersReducedMotion`, following changes live. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, onServer);
}

/** Whether the device itself asks for reduced motion. */
export function useDeviceReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, device, onServer);
}

/** Tells the style sheet, which only knows about the device by itself. */
export function markReducedMotion() {
  const root = document.documentElement;
  if (chosen()) root.dataset.motion = LESS;
  else delete root.dataset.motion;
}

export function chooseReducedMotion(less: boolean) {
  try {
    if (less) localStorage.setItem(KEY, LESS);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the choice cannot be kept.
  }
  markReducedMotion();
  for (const listener of listeners) listener();
}
