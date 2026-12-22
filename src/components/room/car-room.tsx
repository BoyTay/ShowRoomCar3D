"use client";

import {
  Armchair,
  Camera,
  ChevronDown,
  ChevronLeft,
  DoorClosed,
  DoorOpen,
  Lightbulb,
  Maximize,
  Minimize,
  Mountain,
  RotateCw,
  Share2,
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
import { usePrefersReducedMotion } from "@/components/lobby/use-reduced-motion";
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
import {
  ROOM_SCENES,
  SCENE_TONE,
  type RoomScene,
} from "@/lib/configurator/scenes";
import type { SeatName } from "@/lib/configurator/seats";
import { readConfig, writeConfig } from "@/lib/configurator/share";
import { ROOM_VIEWS, type RoomView } from "@/lib/configurator/views";
import { pickInitialMode } from "@/lib/lobby/mode";
import { lobbyPrice } from "@/lib/lobby/price";
import type { Quality } from "@/lib/lobby/types";
import { formatMoney, type Currency, type ForeignCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { OptionDock } from "./option-dock";
import type { Shutter } from "./photo-shutter";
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
  "hover:bg-foreground/10 dark:hover:bg-foreground/10 aria-pressed:bg-foreground/20 aria-pressed:hover:bg-foreground/25 dark:aria-pressed:hover:bg-foreground/25";

const LOADING: RoomLoad = { status: "loading", percent: null };
const NO_MODEL: RoomModel = { materials: [], doors: false, seats: [] };
/** Getting in and out is a cut through black; one way takes this long (ms). */
const BLINK = 200;
/** How long a message about a photo or a link stays (ms). */
const NOTICE = 5000;
/** Cars whose opening was seen; a reload plays it again. */
const opened = new Set<string>();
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
    <span className="text-foreground/75 block text-sm">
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
  const [scene, setScene] = useState<RoomScene>("dark");
  /** On screen now; behind `scene` while a photo downloads. */
  const [shownScene, setShownScene] = useState<RoomScene>("dark");
  const [sceneFailed, setSceneFailed] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [selection, setSelection] = useState(() => defaultSelection(options));
  const [view, setView] = useState<RoomView | null>("quarter");
  /** Where the visitor sits, or null outside the car. */
  const [wantedSeat, setSeat] = useState<SeatName | null>(null);
  // A link may ask for a seat this car does not have.
  const seat =
    wantedSeat && model.seats.includes(wantedSeat) ? wantedSeat : null;
  const [looked, setLooked] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const blink = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reduced = usePrefersReducedMotion();
  const [turning, setTurning] = useState(false);
  /** The link's configuration has been read; from then on the link follows. */
  const [restored, setRestored] = useState(false);
  const [opening, setOpening] = useState(false);
  const [notice, setNotice] = useState<
    "copied" | "copyFailed" | "saved" | "photoFailed" | null
  >(null);
  const shutter = useRef<Shutter>(null);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const device = readDevice();
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only facts, known after mount. */
    setQuality(device.webgl2 ? pickInitialMode(device).quality : "none");
    setCanFullscreen(document.fullscreenEnabled === true);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onChange = () =>
      setFullscreen(document.fullscreenElement === room.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Once: the page may be hidden and shown again with the visitor's choices.
  useEffect(() => {
    if (restored) return;
    const config = readConfig(new URLSearchParams(location.search), options);
    /* eslint-disable react-hooks/set-state-in-effect -- the page is prerendered without its query. */
    setSelection(config.selection);
    setScene(config.scene);
    setLightsOn(config.lights);
    setDoorsOpen(config.doors);
    setView(config.view);
    setSeat(config.seat);
    // A link to a configuration shows it at once.
    setOpening(
      !opened.has(slug) &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches &&
        writeConfig(new URLSearchParams(), config, options).size === 0,
    );
    setRestored(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [restored, options, slug]);

  // Until the model is in, a link's seat may still turn out to exist.
  const linkSeat = load.status === "ready" ? seat : wantedSeat;
  // The address always leads back here, for sharing and for a reload.
  useEffect(() => {
    if (!restored) return;
    const query = writeConfig(
      new URLSearchParams(location.search),
      {
        selection,
        scene,
        lights: lightsOn,
        doors: doorsOpen,
        view,
        seat: linkSeat,
      },
      options,
    ).toString();
    if (query === new URLSearchParams(location.search).toString()) return;
    history.replaceState(
      null,
      "",
      `${location.pathname}${query ? `?${query}` : ""}${location.hash}`,
    );
  }, [
    restored,
    selection,
    scene,
    lightsOn,
    doorsOpen,
    view,
    linkSeat,
    options,
  ]);

  const onOpened = useCallback(() => {
    opened.add(slug);
    setOpening(false);
  }, [slug]);

  // Any key or press ends the opening.
  useEffect(() => {
    if (!opening) return;
    window.addEventListener("keydown", onOpened);
    window.addEventListener("pointerdown", onOpened);
    return () => {
      window.removeEventListener("keydown", onOpened);
      window.removeEventListener("pointerdown", onOpened);
    };
  }, [opening, onOpened]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE);
    return () => clearTimeout(timer);
  }, [notice]);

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
    setLooked(true);
  }, []);

  useEffect(() => () => clearTimeout(blink.current), []);

  /** Takes a seat, or gets out of the car. */
  function sit(next: SeatName | null) {
    clearTimeout(blink.current);
    const move = () => {
      setSeat(next);
      setView(next ? null : "quarter");
      setTurning(false);
      setLooked(false);
      setBlinking(false);
    };
    if (reduced) return move();
    setBlinking(true);
    blink.current = setTimeout(move, BLINK);
  }

  // Told once per choice: the wanted scenery, or the old one if it failed.
  const onScene = useCallback(
    (shown: RoomScene) => {
      setShownScene(shown);
      if (shown === scene) return;
      setScene(shown);
      setSceneFailed(true);
    },
    [scene],
  );

  function onCanvasError(error: unknown) {
    console.error("car room: viewer failed", error);
    setLoad({ status: "error", percent: null });
  }

  function retry() {
    setLoad(LOADING);
    clearTimeout(blink.current);
    setBlinking(false);
    setSeat(null);
    setView("quarter");
    setDoorsOpen(false);
    setCanvas((c) => ({
      attempt: c.attempt + 1,
      RoomCanvas: newRoomCanvas(),
    }));
  }

  async function takePhoto() {
    try {
      if (!shutter.current) throw new Error("no canvas");
      const photo = await shutter.current({
        title: `${name} ${year}`,
        note: "Showroom 3D",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(photo);
      link.download = `${slug}.jpg`;
      link.click();
      // Not at once: Safari still reads it after the click.
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      setNotice("saved");
    } catch (error) {
      console.error("car room: photo failed", error);
      setNotice("photoFailed");
    }
  }

  async function share() {
    const url = location.href;
    // Phones have a share sheet; on a computer a copied link is quicker.
    if (matchMedia("(pointer: coarse)").matches && navigator.share) {
      try {
        await navigator.share({ title: `${name} ${year}`, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        console.error("car room: share sheet refused", error);
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("copied");
    } catch (error) {
      console.error("car room: copying refused", error);
      setNotice("copyFailed");
    }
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
      className="flex h-[calc(100svh-3.5rem)] min-h-[36rem] flex-col"
    >
      <div
        // `dark` and its absence pick the text colour that reads on the scene.
        className={cn(
          "text-foreground relative min-h-0 flex-1 overflow-hidden",
          seat || SCENE_TONE[shownScene] === "dark"
            ? "dark bg-[#0d0f14]"
            : "bg-[#d5d8dc]",
        )}
      >
        <div
          role="img"
          aria-label={t(seat ? "inside" : "stage", { name })}
          className="absolute inset-0"
        >
          {restored && (quality === "high" || quality === "low") ? (
            <FallbackBoundary
              key={attempt}
              fallback={null}
              onError={onCanvasError}
            >
              <RoomCanvas
                glbUrl={glbUrl}
                colors={colors}
                view={view}
                seat={seat}
                turning={turning}
                quality={quality}
                onLoad={setLoad}
                scene={scene}
                lightsOn={lightsOn}
                doorsOpen={doorsOpen}
                onModel={setModel}
                onScene={onScene}
                onGrab={onGrab}
                opening={opening}
                onOpened={onOpened}
                shutter={shutter}
              />
            </FallbackBoundary>
          ) : null}
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 bg-black transition-opacity duration-200 motion-reduce:hidden",
            blinking ? "opacity-100" : "opacity-0",
          )}
        />

        <div className="from-background/70 via-background/40 pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-3 bg-linear-to-b to-transparent p-4 pb-14 [text-shadow:0_0_10px_var(--background)] sm:p-6 sm:pb-16">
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
              {name}{" "}
              <span className="text-foreground/75 font-normal">{year}</span>
            </h1>
            <p className="mt-1 text-lg tabular-nums" data-testid="room-total">
              {money(total)}
            </p>
            <Suspense fallback={null}>
              <ApproxPrice vnd={total} pricing={pricing} />
            </Suspense>
            {extras > 0 ? (
              <p className="text-foreground/75 text-sm">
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

        <p
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-36 z-10 px-6 text-center text-sm [text-shadow:0_0_10px_var(--background)] sm:bottom-28 xl:bottom-20"
        >
          {!ready
            ? ""
            : notice
              ? t(`notices.${notice}`)
              : sceneFailed
                ? t("scenes.failed")
                : scene !== shownScene
                  ? t("scenes.loading")
                  : seat && !looked
                    ? t("seats.hint")
                    : ""}
        </p>

        {quality === "none" ? (
          <p
            role="status"
            className="absolute inset-x-0 bottom-8 px-6 text-center text-sm"
          >
            {t("noWebgl")}
          </p>
        ) : ready && opening ? (
          <div className="absolute right-0 bottom-0 p-3 sm:px-6">
            <Button
              type="button"
              variant="ghost"
              className={SCENE_BUTTON}
              onClick={onOpened}
            >
              {t("skip")}
            </Button>
          </div>
        ) : ready ? (
          <div
            className={cn(
              "from-background/70 absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-linear-to-t to-transparent p-3 pt-10 sm:px-6",
              // Light leather may lie right behind the buttons.
              seat && "from-background/85 via-background/60 pt-16",
            )}
          >
            <div
              role="group"
              aria-label={t(seat ? "seats.label" : "views.label")}
              className="flex flex-wrap gap-1"
            >
              {seat
                ? model.seats.map((s) => (
                    <Button
                      key={s}
                      type="button"
                      variant="ghost"
                      aria-pressed={seat === s}
                      onClick={() => sit(s)}
                      className={SCENE_BUTTON}
                    >
                      {t(`seats.${s}`)}
                    </Button>
                  ))
                : ROOM_VIEWS.map((v) => (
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
              <label
                className={cn(
                  SCENE_BUTTON,
                  "has-focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1.5 rounded-lg pl-2.5 text-sm font-medium has-focus-visible:ring-3",
                )}
              >
                <Mountain aria-hidden="true" className="size-4" />
                <span className="sr-only">{t("scenes.label")}</span>
                <select
                  value={scene}
                  onChange={(e) => {
                    setSceneFailed(false);
                    setScene(e.target.value as RoomScene);
                  }}
                  // Safari draws its own light box behind a native select.
                  className="-mr-5 h-full cursor-pointer appearance-none rounded-lg bg-transparent pr-6 outline-none"
                >
                  {ROOM_SCENES.map((s) => (
                    <option
                      key={s}
                      value={s}
                      className="bg-background text-foreground"
                    >
                      {t(`scenes.${s}`)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none size-4"
                />
              </label>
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
              {seat ? null : (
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
              )}
              {/* Last, so that it stays under the pointer as the others change. */}
              {model.seats.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  aria-pressed={seat !== null}
                  onClick={() => sit(seat ? null : (model.seats[0] ?? null))}
                  className={SCENE_BUTTON}
                >
                  <Armchair aria-hidden="true" />
                  {t("seats.sit")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={SCENE_BUTTON}
                aria-label={t("photo")}
                title={t("photo")}
                onClick={takePhoto}
              >
                <Camera aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={SCENE_BUTTON}
                aria-label={t("share")}
                title={t("share")}
                onClick={share}
              >
                <Share2 aria-hidden="true" />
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
        <div className="dark bg-background text-foreground">
          <OptionDock
            groups={groups}
            selection={selection}
            onChoose={(type: OptionType, id) =>
              setSelection((s) => ({ ...s, [type]: id }))
            }
          />
        </div>
      ) : null}
    </section>
  );
}
