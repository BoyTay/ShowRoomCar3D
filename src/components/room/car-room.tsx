"use client";

import {
  ChevronLeft,
  DoorClosed,
  DoorOpen,
  Lightbulb,
  Maximize,
  Minimize,
  RotateCw,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { readDevice } from "@/components/lobby/read-device";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  colorsFor,
  defaultSelection,
  groupOptions,
  optionsTotal,
  type OptionType,
  type RoomOption,
} from "@/lib/configurator/options";
import { ROOM_VIEWS, type RoomView } from "@/lib/configurator/views";
import { pickInitialMode } from "@/lib/lobby/mode";
import { lobbyPrice } from "@/lib/lobby/price";
import type { Quality } from "@/lib/lobby/types";
import { formatMoney, type Currency, type ForeignCurrency } from "@/lib/money";
import { OptionDock } from "./option-dock";
import type { RoomLoad, RoomModel } from "./room-canvas";

/**
 * The only door to three/R3F on this page. Made anew for every attempt,
 * because React.lazy (inside next/dynamic) remembers a failed import for good.
 */
const newRoomCanvas = () =>
  dynamic(() => import("./room-canvas"), { ssr: false });

export type RoomPricing = {
  currency: Currency;
  rates: Partial<Record<ForeignCurrency, number>>;
};

type Props = {
  slug: string;
  name: string;
  year: number;
  priceVnd: number;
  glbUrl: string;
  options: RoomOption[];
  /** The visitor's display currency; read per request, so it streams in. */
  pricing: Promise<RoomPricing>;
};

/** Buttons over the scene: the pressed one stays marked while hovered. */
const SCENE_BUTTON =
  "hover:bg-white/10 dark:hover:bg-white/10 aria-pressed:bg-white/20 dark:aria-pressed:hover:bg-white/25";

const LOADING: RoomLoad = { status: "loading", percent: null };
const NO_MODEL: RoomModel = { materials: [], doors: false };
/** The lamps' names in a GLB; the drawing half (three/lights) lights them. */
const isLamp = (material: string) =>
  material === "light_front" || material === "light_rear";

/** The "approx." line in the visitor's currency, once that is known. */
function ApproxPrice({
  vnd,
  pricing,
}: {
  vnd: number;
  pricing: Promise<RoomPricing>;
}) {
  const t = useTranslations("Currency");
  const locale = useLocale() as Locale;
  const { currency, rates } = use(pricing);
  const { approxAmount } = lobbyPrice(vnd, currency, rates, locale);
  if (!approxAmount) return null;
  return (
    <span className="block text-sm text-white/75">
      {t("approx", { amount: approxAmount })}
    </span>
  );
}

/**
 * One car's 3D room: its name and running total over the scene, the camera
 * buttons, and the samples below. The scene itself is RoomCanvas, asked for
 * after mount; everything else is in the page's HTML.
 */
export function CarRoom({
  slug,
  name,
  year,
  priceVnd,
  glbUrl,
  options,
  pricing,
}: Props) {
  const t = useTranslations("Room");
  const locale = useLocale() as Locale;
  const room = useRef<HTMLElement>(null);
  const [quality, setQuality] = useState<Quality | "none" | null>(null);
  const [{ attempt, RoomCanvas }, setCanvas] = useState(() => ({
    attempt: 0,
    RoomCanvas: newRoomCanvas(),
  }));
  const [load, setLoad] = useState<RoomLoad>(LOADING);
  const [model, setModel] = useState<RoomModel>(NO_MODEL);
  const [lightsOn, setLightsOn] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [selection, setSelection] = useState(() => defaultSelection(options));
  const [view, setView] = useState<RoomView | null>("quarter");
  const [turning, setTurning] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const device = readDevice();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only facts, known after mount.
    setQuality(device.webgl2 ? pickInitialMode(device).quality : "none");
    setCanFullscreen(document.fullscreenEnabled === true);
    const onChange = () =>
      setFullscreen(document.fullscreenElement === room.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const ready = load.status === "ready";
  const groups = useMemo(
    () => (ready ? groupOptions(options, model.materials) : []),
    [ready, options, model],
  );
  // Every option's material, whether the model has it or not: the canvas skips
  // the missing ones, and the first frame already wears the default colours.
  const colors = useMemo(
    () =>
      colorsFor(
        groupOptions(
          options,
          options.map((o) => o.materialKey),
        ),
        selection,
      ),
    [options, selection],
  );
  const extras = optionsTotal(groups, selection);
  const total = priceVnd + extras;
  const money = (vnd: number) => formatMoney(vnd, "VND", locale);

  const onGrab = useCallback(() => {
    setView(null);
    setTurning(false);
  }, []);

  function onCanvasError(error: unknown) {
    console.error("car room: viewer failed", error);
    setLoad({ status: "error", percent: null });
  }

  function retry() {
    setLoad(LOADING);
    setView("quarter");
    setDoorsOpen(false);
    setCanvas((c) => ({
      attempt: c.attempt + 1,
      RoomCanvas: newRoomCanvas(),
    }));
  }

  function toggleFullscreen() {
    const change = fullscreen
      ? document.exitFullscreen()
      : room.current?.requestFullscreen();
    change?.catch((error: unknown) =>
      console.error("car room: fullscreen refused", error),
    );
  }

  return (
    <section
      ref={room}
      aria-labelledby="room-heading"
      data-testid="car-room"
      data-room-load={quality === "none" ? "unsupported" : load.status}
      className="dark bg-background text-foreground flex h-[calc(100svh-3.5rem)] min-h-[36rem] flex-col"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0d0f14] text-white">
        <div
          role="img"
          aria-label={t("stage", { name })}
          className="absolute inset-0"
        >
          {quality === "high" || quality === "low" ? (
            <FallbackBoundary
              key={attempt}
              fallback={null}
              onError={onCanvasError}
            >
              <RoomCanvas
                glbUrl={glbUrl}
                colors={colors}
                view={view}
                turning={turning}
                quality={quality}
                onLoad={setLoad}
                lightsOn={lightsOn}
                doorsOpen={doorsOpen}
                onModel={setModel}
                onGrab={onGrab}
              />
            </FallbackBoundary>
          ) : null}
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-3 p-4 sm:p-6">
          <Link
            href={`/cars/${slug}`}
            className="pointer-events-auto inline-flex w-fit items-center gap-1 text-sm underline-offset-4 hover:underline"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
            {t("back")}
          </Link>
          <div>
            <h1
              id="room-heading"
              className="text-2xl font-semibold tracking-tight sm:text-4xl"
            >
              {name} <span className="font-normal text-white/75">{year}</span>
            </h1>
            <p className="mt-1 text-lg tabular-nums" data-testid="room-total">
              {money(total)}
            </p>
            <Suspense fallback={null}>
              <ApproxPrice vnd={total} pricing={pricing} />
            </Suspense>
            {extras > 0 ? (
              <p className="text-sm text-white/75">
                {t("breakdown", {
                  base: money(priceVnd),
                  extras: money(extras),
                })}
              </p>
            ) : null}
            {/* Said once per choice; the price above would be read in bits. */}
            <p role="status" className="sr-only">
              {ready ? t("total", { amount: money(total) }) : ""}
            </p>
          </div>
        </div>

        {quality === "none" ? (
          <p
            role="status"
            className="absolute inset-x-0 bottom-8 px-6 text-center text-sm"
          >
            {t("noWebgl")}
          </p>
        ) : ready ? (
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-linear-to-t from-black/70 to-transparent p-3 pt-10 sm:px-6">
            <div
              role="group"
              aria-label={t("views.label")}
              className="flex flex-wrap gap-1"
            >
              {ROOM_VIEWS.map((v) => (
                <Button
                  key={v}
                  type="button"
                  variant="ghost"
                  aria-pressed={view === v}
                  onClick={() => {
                    setTurning(false);
                    setView(v);
                  }}
                  className={SCENE_BUTTON}
                >
                  {t(`views.${v}`)}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {model.materials.some(isLamp) ? (
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={lightsOn}
                  onClick={() => setLightsOn((on) => !on)}
                  className={SCENE_BUTTON}
                >
                  <Lightbulb aria-hidden="true" />
                  {t("lights")}
                </Button>
              ) : null}
              {model.doors ? (
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={doorsOpen}
                  onClick={() => setDoorsOpen((open) => !open)}
                  className={SCENE_BUTTON}
                >
                  {doorsOpen ? (
                    <DoorOpen aria-hidden="true" />
                  ) : (
                    <DoorClosed aria-hidden="true" />
                  )}
                  {t("doors")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                aria-pressed={turning}
                onClick={() => {
                  setView(null);
                  setTurning((on) => !on);
                }}
                className={SCENE_BUTTON}
              >
                <RotateCw aria-hidden="true" />
                {t("turn")}
              </Button>
              {canFullscreen ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className={SCENE_BUTTON}
                  aria-label={t(fullscreen ? "exitFullscreen" : "fullscreen")}
                  title={t(fullscreen ? "exitFullscreen" : "fullscreen")}
                  onClick={toggleFullscreen}
                >
                  {fullscreen ? (
                    <Minimize aria-hidden="true" />
                  ) : (
                    <Maximize aria-hidden="true" />
                  )}
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 px-6 text-center text-sm"
          >
            {load.status === "error" ? (
              <>
                <p>{t("error")}</p>
                <Button type="button" variant="secondary" onClick={retry}>
                  {t("retry")}
                </Button>
              </>
            ) : (
              <p>
                {load.percent === null
                  ? t("loading")
                  : t("progress", { percent: load.percent })}
              </p>
            )}
          </div>
        )}
      </div>

      {groups.length > 0 ? (
        <OptionDock
          groups={groups}
          selection={selection}
          onChoose={(type: OptionType, id) =>
            setSelection((s) => ({ ...s, [type]: id }))
          }
        />
      ) : null}
    </section>
  );
}
