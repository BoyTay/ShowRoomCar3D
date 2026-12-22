"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import type { ModeReason } from "@/lib/lobby/mode";
import type {
  LoadState,
  LobbyCar,
  Mode,
  Pose,
  Quality,
} from "@/lib/lobby/types";
import type { Currency, ForeignCurrency } from "@/lib/money";

/** localStorage key holding the mode the visitor picked with the 3D/2D button. */
export const MODE_STORAGE_KEY = "lobby-mode";

/** What LobbyCamera (inside the Canvas) lets the DOM controls do to the camera. */
export type CameraRig = {
  /** Moves the camera to `pose`: a ~1 s flight when smooth, a jump otherwise. */
  flyTo(pose: Pose, smooth: boolean): void;
  /** Moves the camera towards (positive) or away from (negative) its target, in metres. */
  dolly(distance: number, smooth: boolean): void;
};

export type LobbyState = {
  cars: LobbyCar[];
  mode: Mode;
  modeReason: ModeReason | "fps" | "context-lost" | "user" | "retry";
  quality: Quality;
  focusedIndex: number;
  hoveredSlug: string | null;
  selectedSlug: string | null;
  load: Record<string, LoadState>;
  autoBytes: number;
  neighboursAllowed: boolean;
  ready: boolean;
  currency: Currency;
  rates: Partial<Record<ForeignCurrency, number>>;
  favoriteIds: string[];
  /** Registered by LobbyCamera while the Canvas is mounted. */
  camera: CameraRig | null;
  /** True while the camera flies to a pose (never with reduced motion). */
  cameraMoving: boolean;
  setMode(m: Mode, reason: LobbyState["modeReason"]): void;
  setQuality(q: Quality): void;
  /**
   * "Try 3D again" after a runtime fallback: back to 3D (a fresh Canvas), not
   * remembered. After an FPS fallback it comes back in low quality.
   */
  retry3d(): void;
  focus(index: number): void;
  hover(slug: string | null): void;
  select(slug: string | null): void;
  setLoad(slug: string, patch: Partial<LoadState>): void;
  addAutoBytes(n: number): void;
  allowNeighbours(): void;
  markReady(): void;
  setCamera(rig: CameraRig | null): void;
  setCameraMoving(moving: boolean): void;
  /** The header's display currency changed (the page refreshed its props). */
  setPricing(
    currency: Currency,
    rates: Partial<Record<ForeignCurrency, number>>,
  ): void;
  /** The page refreshed (a heart was toggled): the favourites follow. */
  setFavoriteIds(ids: string[]): void;
  /** Forwards to the camera rig; does nothing before the Canvas has one. */
  flyTo(pose: Pose, smooth: boolean): void;
  dolly(distance: number, smooth: boolean): void;
};

const IDLE_LOAD: LoadState = {
  status: "idle",
  loaded: 0,
  total: null,
  auto: false,
};

export function createLobbyStore(
  init: Pick<
    LobbyState,
    | "cars"
    | "mode"
    | "modeReason"
    | "quality"
    | "currency"
    | "rates"
    | "favoriteIds"
  >,
): StoreApi<LobbyState> {
  return createStore<LobbyState>()((set, get) => ({
    ...init,
    focusedIndex: Math.floor(init.cars.length / 2),
    hoveredSlug: null,
    selectedSlug: null,
    load: {},
    autoBytes: 0,
    neighboursAllowed: false,
    ready: false,
    camera: null,
    cameraMoving: false,
    setMode(mode, modeReason) {
      // Only an explicit choice is remembered; automatic fallbacks are not.
      if (modeReason === "user") {
        try {
          localStorage.setItem(MODE_STORAGE_KEY, mode);
        } catch {
          // Storage may be blocked (private mode, quota): the choice lasts this visit.
        }
      }
      set({ mode, modeReason });
    },
    setQuality: (quality) => set({ quality }),
    retry3d: () =>
      set((s) => ({
        mode: "3d",
        modeReason: "retry",
        ...(s.modeReason === "fps" ? { quality: "low" as const } : {}),
      })),
    focus: (focusedIndex) => set({ focusedIndex }),
    hover: (hoveredSlug) => set({ hoveredSlug }),
    select: (selectedSlug) => set({ selectedSlug }),
    setLoad: (slug, patch) =>
      set((s) => ({
        load: {
          ...s.load,
          [slug]: { ...(s.load[slug] ?? IDLE_LOAD), ...patch },
        },
      })),
    addAutoBytes: (n) => set((s) => ({ autoBytes: s.autoBytes + n })),
    allowNeighbours: () => set({ neighboursAllowed: true }),
    markReady: () => set({ ready: true }),
    setCamera: (camera) => set({ camera }),
    setCameraMoving: (cameraMoving) => set({ cameraMoving }),
    setPricing: (currency, rates) => set({ currency, rates }),
    setFavoriteIds: (favoriteIds) => set({ favoriteIds }),
    flyTo: (pose, smooth) => get().camera?.flyTo(pose, smooth),
    dolly: (distance, smooth) => get().camera?.dolly(distance, smooth),
  }));
}

const LobbyStoreContext = createContext<StoreApi<LobbyState> | null>(null);

export function LobbyStoreProvider({
  store,
  children,
}: {
  store: StoreApi<LobbyState>;
  children: ReactNode;
}) {
  return (
    <LobbyStoreContext.Provider value={store}>
      {children}
    </LobbyStoreContext.Provider>
  );
}

export function useLobby<T>(selector: (s: LobbyState) => T): T {
  const store = useContext(LobbyStoreContext);
  if (!store)
    throw new Error("useLobby must be used inside LobbyStoreProvider");
  return useStore(store, selector);
}

/** The store itself, for code that reads or subscribes outside of render. */
export function useLobbyStore(): StoreApi<LobbyState> {
  const store = useContext(LobbyStoreContext);
  if (!store)
    throw new Error("useLobbyStore must be used inside LobbyStoreProvider");
  return store;
}
