"use client";

import { IconArrowDown } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentType,
} from "react";
import type { StoreApi } from "zustand/vanilla";
import { Button } from "@/components/ui/button";
import { useStore } from "zustand";
import { gate } from "@/lib/lobby/gate";
import { readLobbyState } from "@/lib/lobby/history";
import { pickInitialMode } from "@/lib/lobby/mode";
import type { LobbyCar } from "@/lib/lobby/types";
import type { Currency, ForeignCurrency } from "@/lib/money";
import {
  createLobbyStore,
  LobbyStoreProvider,
  useLobby,
  useLobbyStore,
  type LobbyState,
} from "./lobby-store";
import { CarPanel } from "./car-panel";
import { FallbackBoundary } from "./fallback-boundary";
import { LOBBY_GRID_ID, LOBBY_HALL_ID } from "./ids";
import { LobbyControls, LobbyHall } from "./lobby-controls";
import { loadCanvas } from "./preload-canvas";
import { useLoadProgress } from "./use-load-progress";
import { applyContextLost } from "./performance";
import { readDevice } from "./read-device";
import { SoundButton } from "./sound-button";
import { useHallSound } from "./use-hall-sound";
import { useLobbyHistorySync } from "./use-hall-actions";

type IslandProps = {
  cars: LobbyCar[];
  currency: Currency;
  rates: Partial<Record<ForeignCurrency, number>>;
  favoriteIds: string[];
};

/** Resolves once the browser is idle (or after 200 ms where idle callbacks are missing). */
function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(run);
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(run, 200);
  return () => clearTimeout(id);
}

/**
 * Client island of the lobby. Renders nothing on the server and on the first
 * client render (the device checks need the browser, and this keeps hydration
 * exact), then picks 3D or 2D. An empty lobby renders nothing at all and never
 * asks for the 3D bundle.
 */
export function LobbyIsland(props: IslandProps) {
  if (props.cars.length === 0) return null;
  return <LobbyIslandMounted {...props} />;
}

function LobbyIslandMounted({
  cars,
  currency,
  rates,
  favoriteIds,
}: IslandProps) {
  const [store, setStore] = useState<StoreApi<LobbyState> | null>(null);

  useEffect(() => {
    const device = readDevice();
    const { mode, quality, reason } = pickInitialMode(device);
    const next = createLobbyStore({
      cars,
      mode,
      modeReason: reason,
      quality,
      currency,
      rates,
      favoriteIds,
    });
    // Back from a car's detail page lands on the lobby's entry for that car:
    // the hall mounts again, so open the car the entry names.
    const slug = readLobbyState(history.state)?.slug;
    const index = cars.findIndex((c) => c.slug === slug);
    const open = cars[index];
    if (open) {
      const s = next.getState();
      s.focus(index);
      s.select(open.slug);
      s.go({ car: open.spot, open: true }, false);
      gate.getState().arrive();
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the store needs browser-only facts, so it can only be made after mount.
    setStore(next);
    // The cars do not change while the page is open; pricing and favourites
    // are synced by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Changing the header currency refreshes the page's props (the router's URL
  // stays the hall's even with a car open, see hall-url.ts); the store (and
  // with it the Canvas) stays, only the prices follow.
  useEffect(() => {
    store?.getState().setPricing(currency, rates);
  }, [store, currency, rates]);

  // A heart toggled anywhere on the page (panel or grid) refreshes these too.
  useEffect(() => {
    store?.getState().setFavoriteIds(favoriteIds);
  }, [store, favoriteIds]);

  if (!store) return null;
  return (
    <LobbyStoreProvider store={store}>
      <LobbyStage />
    </LobbyStoreProvider>
  );
}

function LobbyStage() {
  const t = useTranslations("Lobby");
  const store = useLobbyStore();
  const mode = useLobby((s) => s.mode);
  const reason = useLobby((s) => s.modeReason);
  const setMode = useLobby((s) => s.setMode);
  const retry3d = useLobby((s) => s.retry3d);
  const [idle, setIdle] = useState(false);
  const [LobbyCanvas, setCanvas] = useState<ComponentType | null>(null);
  const [attempt, setAttempt] = useState(0);
  // "Try 3D again" removes the button that had focus: put it on the hall.
  const focusHall = useRef(false);
  const phase = useStore(gate, (s) => s.phase);
  const veil = useStore(gate, (s) => s.veil);
  const inside = mode === "3d" && phase === "inside";
  useLobbyHistorySync();
  useLoadProgress();
  useHallSound();

  // In 2D nobody stands on the forecourt: back to 3D leads into the hall.
  useEffect(() => {
    if (mode === "2d") gate.getState().leave3d();
  }, [mode]);

  // Walking in hides the button that had focus, too.
  useEffect(() => {
    if (phase === "entering") focusHall.current = true;
  }, [phase]);
  useEffect(() => {
    if (!inside || !focusHall.current) return;
    focusHall.current = false;
    document.getElementById(LOBBY_HALL_ID)?.focus({ preventScroll: true });
  }, [inside]);

  // Build the scene only once the page has painted and gone quiet.
  useEffect(() => {
    if (mode !== "3d" || idle) return;
    return whenIdle(() => setIdle(true));
  }, [mode, idle]);

  // The 3D chunk did not load, or the scene threw (e.g. no WebGL context):
  // show the 2D notice, and have a fresh canvas ready for "Try 3D again".
  function onCanvasError(error: unknown) {
    console.error("lobby: 3D hall failed", error);
    applyContextLost(store);
    setAttempt((n) => n + 1);
  }
  const onLoadError = useEffectEvent(onCanvasError);

  useEffect(() => {
    if (mode !== "3d" || LobbyCanvas) return;
    let live = true;
    loadCanvas().then(
      (loaded) => {
        if (live) setCanvas(() => loaded);
      },
      (error: unknown) => {
        if (live) onLoadError(error);
      },
    );
    return () => {
      live = false;
    };
  }, [mode, LobbyCanvas]);

  return (
    <div
      className="contents"
      data-gate={mode === "2d" ? "flat" : phase}
      data-foot="tall"
    >
      <LobbyHall active={inside}>
        {mode === "3d" && idle && LobbyCanvas ? (
          <FallbackBoundary
            key={attempt}
            fallback={null}
            onError={onCanvasError}
          >
            <LobbyCanvas />
          </FallbackBoundary>
        ) : null}
        {mode === "3d" ? (
          <div className="hall-veil" data-on={veil || undefined} />
        ) : null}
        {mode === "2d" || inside ? <LobbyControls /> : null}
        <CarPanel />
      </LobbyHall>
      {mode === "3d" && phase === "outside" ? (
        <SoundButton
          wide
          className="absolute top-5 right-5 z-10 md:top-auto md:bottom-10 lg:right-[max(2.5rem,calc(50%-40rem))]"
        />
      ) : null}
      {mode === "3d" && phase === "entering" ? (
        <Button
          type="button"
          variant="scene"
          className="absolute right-5 bottom-6 z-10 lg:right-10"
          onClick={() => gate.getState().skip()}
        >
          {t("skip")}
        </Button>
      ) : null}

      {mode === "2d" ? (
        <div className="absolute inset-x-0 bottom-6 z-10 mx-auto flex w-full max-w-[85rem] flex-col items-start gap-3 px-5 text-sm text-white lg:px-10">
          {reason === "no-webgl2" ? (
            <p role="status">{t("noWebgl")}</p>
          ) : reason === "weak-device" ? (
            <div role="status" className="flex flex-wrap items-center gap-3">
              <p>{t("weakDevice")}</p>
              <Button
                type="button"
                variant="scene"
                size="sm"
                onClick={() => setMode("3d", "user")}
              >
                {t("try3d")}
              </Button>
            </div>
          ) : reason === "fps" || reason === "context-lost" ? (
            // Runtime fallbacks are not remembered: a reload tries 3D again.
            <div role="status" className="flex flex-wrap items-center gap-3">
              <p>{t(reason === "fps" ? "fpsFallback" : "contextLost")}</p>
              <Button
                type="button"
                variant="scene"
                size="sm"
                onClick={() => {
                  focusHall.current = true;
                  retry3d();
                }}
              >
                {t("retry3d")}
              </Button>
            </div>
          ) : null}
          <a
            href={`#${LOBBY_GRID_ID}`}
            className="inline-flex items-center gap-1 underline underline-offset-4"
          >
            {t("gridTitle")}
            <IconArrowDown aria-hidden="true" className="size-4" />
          </a>
        </div>
      ) : null}
    </div>
  );
}
