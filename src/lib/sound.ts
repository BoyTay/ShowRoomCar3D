"use client";

import { useSyncExternalStore } from "react";

const KEY = "sound";
const ON = "on";

const listeners = new Set<() => void>();

/** Off until the visitor turns it on; without storage it lasts this visit. */
let chosen: boolean | null = null;

export function soundOn(): boolean {
  if (chosen === null)
    try {
      chosen = localStorage.getItem(KEY) === ON;
    } catch {
      chosen = false;
    }
  return chosen;
}

function subscribe(onChange: () => void): () => void {
  // Another tab changed it.
  const onStorage = () => {
    chosen = null;
    onChange();
  };
  addEventListener("storage", onStorage);
  listeners.add(onChange);
  return () => {
    removeEventListener("storage", onStorage);
    listeners.delete(onChange);
  };
}

const onServer = () => false;

/** Whether the visitor wants to hear the showroom. */
export function useSoundOn(): boolean {
  return useSyncExternalStore(subscribe, soundOn, onServer);
}

export function chooseSound(on: boolean) {
  chosen = on;
  try {
    if (on) localStorage.setItem(KEY, ON);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the choice lasts this visit.
  }
  for (const listener of listeners) listener();
}
