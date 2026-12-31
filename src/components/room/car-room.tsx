"use client";

import {
  IconArmchair,
  IconBookmark,
  IconCamera,
  IconChevronDown,
  IconChevronLeft,
  IconDoor,
  IconDoorEnter,
  IconBulb,
  IconMaximize,
  IconMinimize,
  IconMountain,
  IconRotateClockwise,
  IconShare2,
} from "@tabler/icons-react";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { unstable_rethrow } from "next/navigation";
import {
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  saveConfig,
  type SaveConfigResult,
} from "@/app/[locale]/account/configs/actions";
import { FallbackBoundary } from "@/components/lobby/fallback-boundary";
import { readDevice } from "@/components/lobby/read-device";
import {
  prefersReducedMotion,
  usePrefersReducedMotion,
} from "@/lib/reduced-motion";
import { Button, buttonVariants } from "@/components/ui/button";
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

type SaveError = Extract<SaveConfigResult, { ok: false }>["error"];

type Props = {
  /** The car to keep configurations of, or null when it cannot be kept. */
  saveAs: string | null;
  slug: string;
  name: string;
  year: number;
  priceVnd: number;
  glbUrl: string;
  options: RoomOption[];
  /** The visitor's display currency; read per request, so it streams in. */
  pricing: Promise<RoomPricing>;
};

/** Same side edges as the header, at any width. */
const EDGES = "px-5 lg:px-[max(2.5rem,calc(50%-40rem))]";
/** One line of buttons to swipe on a phone, so that they do not hide the car. */
const SCENE_ROW =
  "flex gap-1 max-sm:-mx-5 max-sm:w-screen max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 max-sm:*:px-3 sm:flex-wrap";

const LOADING: RoomLoad = { status: "loading", percent: null };
const NO_MODEL: RoomModel = { materials: [], doors: false, seats: [] };
/** Getting in and out is a cut through black; one way takes this long (ms). */
const BLINK = 200;
/** How long a message about a photo or a link stays (ms). */
const NOTICE = 8000;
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
  saveAs,
  slug,
  name,
  year,
  priceVnd,
  glbUrl,
  options,
  pricing,
}: Props) {
  const t = useTranslations("Room");
  const tHeader = useTranslations("Header");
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
    | "copied"
    | "copyFailed"
    | "saved"
    | "photoFailed"
    | "configSaved"
    | SaveError
    | null
  >(null);
  const [saving, startSaving] = useTransition();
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
        !prefersReducedMotion() &&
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
        note: tHeader("brand"),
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

  function save(carId: string) {
    startSaving(async () => {
      try {
        const result = await saveConfig({
          carId,
          path: location.pathname + location.search,
          shown: groups.map((group) => group.type),
        });
        setNotice(result.ok ? "configSaved" : result.error);
      } catch (error) {
        // Not Next's own signal: signed-out visitors leave for /login.
        unstable_rethrow(error);
        console.error("car room: saving failed", error);
        setNotice("failed");
      }
    });
  }

  function toggleFullscreen() {
    const change = fullscreen
      ? document.exitFullscreen()
      : room.current?.requestFullscreen();
    change?.catch((error: unknown) =>
      console.error("car room: fullscreen refused", error),
    );
  }

  const message = !ready
    ? null
    : notice
      ? t(`notices.${notice}`)
      : sceneFailed
        ? t("scenes.failed")
        : scene !== shownScene
          ? t("scenes.loading")
          : seat && !looked
            ? t("seats.hint")
            : null;

  return (
    <section
      ref={room}
      aria-labelledby="room-heading"
      data-testid="car-room"
      data-room-load={quality === "none" ? "unsupported" : load.status}
      className="flex h-[calc(100svh-var(--header-height))] min-h-[36rem] flex-col"
    >
      <div
        // `light` or its absence picks the colours that read on the scene.
        className={cn(
          "text-foreground relative min-h-0 flex-1 overflow-hidden",
          seat || SCENE_TONE[shownScene] === "dark"
            ? "bg-background"
            : "light bg-[#d5d8dc]",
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

        <div
          className={cn(
            "from-background/70 via-background/40 pointer-events-none absolute inset-x-0 top-0 flex flex-col bg-linear-to-b to-transparent pt-2 pb-14 [text-shadow:0_0_10px_var(--background)] sm:pb-16",
            EDGES,
          )}
        >
          <Link
            href={`/cars/${slug}`}
            className="pointer-events-auto inline-flex min-h-11 w-fit items-center gap-1 text-sm underline-offset-4 hover:underline"
          >
            <IconChevronLeft aria-hidden="true" className="size-4" />
            {t("back")}
          </Link>
          <div className="max-sm:pr-14">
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

        {ready && !opening ? (
          // Out of the rows below, where a phone would hide them off screen.
          <div className="absolute top-4 right-5 flex gap-1 max-sm:flex-col lg:right-[max(2.5rem,calc(50%-40rem))]">
            {saveAs ? (
              <Button
                type="button"
                variant="scene"
                size="icon"
                aria-label={t("save")}
                title={t("save")}
                loading={saving}
                onClick={() => save(saveAs)}
              >
                {saving ? null : <IconBookmark aria-hidden="true" />}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="scene"
              size="icon"
              aria-label={t("photo")}
              title={t("photo")}
              onClick={takePhoto}
            >
              <IconCamera aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="scene"
              size="icon"
              aria-label={t("share")}
              title={t("share")}
              onClick={share}
            >
              <IconShare2 aria-hidden="true" />
            </Button>
            {canFullscreen ? (
              <Button
                type="button"
                variant="scene"
                size="icon"
                aria-label={t(fullscreen ? "exitFullscreen" : "fullscreen")}
                title={t(fullscreen ? "exitFullscreen" : "fullscreen")}
                onClick={toggleFullscreen}
              >
                {fullscreen ? (
                  <IconMinimize aria-hidden="true" />
                ) : (
                  <IconMaximize aria-hidden="true" />
                )}
              </Button>
            ) : null}
          </div>
        ) : null}

        <p
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-36 z-10 px-6 text-center text-sm sm:bottom-28 xl:bottom-20"
        >
          {message ? (
            // Its own ground: a white car may stand right behind it.
            <span className="bg-scene inline-flex flex-wrap items-center justify-center gap-x-2 rounded-md px-3 py-1.5">
              {message}
              {notice === "configSaved" ? (
                <Link
                  href="/account/configs"
                  className="pointer-events-auto inline-flex min-h-11 items-center font-medium underline underline-offset-4 lg:min-h-0"
                >
                  {t("viewSaved")}
                </Link>
              ) : null}
            </span>
          ) : null}
        </p>

        {quality === "none" ? (
          <p
            role="status"
            className="absolute inset-x-0 bottom-8 px-6 text-center text-sm"
          >
            {t("noWebgl")}
          </p>
        ) : ready && opening ? (
          <div className={cn("absolute right-0 bottom-0 py-3", EDGES)}>
            <Button type="button" variant="scene" onClick={onOpened}>
              {t("skip")}
            </Button>
          </div>
        ) : ready ? (
          <div
            className={cn(
              "from-background/70 absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-linear-to-t to-transparent pt-10 pb-3",
              EDGES,
              // Light leather may lie right behind the buttons.
              seat && "from-background/85 via-background/60 pt-16",
            )}
          >
            <div
              role="group"
              aria-label={t(seat ? "seats.label" : "views.label")}
              className={SCENE_ROW}
            >
              {seat
                ? model.seats.map((s) => (
                    <Button
                      key={s}
                      type="button"
                      variant="scene"
                      aria-pressed={seat === s}
                      onClick={() => sit(s)}
                    >
                      {t(`seats.${s}`)}
                    </Button>
                  ))
                : ROOM_VIEWS.map((v) => (
                    <Button
                      key={v}
                      type="button"
                      variant="scene"
                      aria-pressed={view === v}
                      onClick={() => {
                        setTurning(false);
                        setView(v);
                      }}
                    >
                      {t(`views.${v}`)}
                    </Button>
                  ))}
            </div>
            <div className={SCENE_ROW}>
              <label
                className={cn(
                  buttonVariants({ variant: "scene" }),
                  "pl-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2",
                )}
              >
                <IconMountain aria-hidden="true" className="size-4" />
                <span className="sr-only">{t("scenes.label")}</span>
                <select
                  value={scene}
                  onChange={(e) => {
                    setSceneFailed(false);
                    setScene(e.target.value as RoomScene);
                  }}
                  // Safari draws its own light box behind a native select.
                  className="-mr-5 field-sizing-content h-full cursor-pointer appearance-none rounded-lg bg-transparent pr-6 outline-none"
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
                <IconChevronDown
                  aria-hidden="true"
                  className="pointer-events-none size-4"
                />
              </label>
              {model.materials.some(isLamp) ? (
                <Button
                  type="button"
                  variant="scene"
                  aria-pressed={lightsOn}
                  onClick={() => setLightsOn((on) => !on)}
                >
                  <IconBulb aria-hidden="true" />
                  {t("lights")}
                </Button>
              ) : null}
              {model.doors ? (
                <Button
                  type="button"
                  variant="scene"
                  aria-pressed={doorsOpen}
                  onClick={() => setDoorsOpen((open) => !open)}
                >
                  {doorsOpen ? (
                    <IconDoorEnter aria-hidden="true" />
                  ) : (
                    <IconDoor aria-hidden="true" />
                  )}
                  {t("doors")}
                </Button>
              ) : null}
              {seat ? null : (
                <Button
                  type="button"
                  variant="scene"
                  aria-pressed={turning}
                  onClick={() => {
                    setView(null);
                    setTurning((on) => !on);
                  }}
                >
                  <IconRotateClockwise aria-hidden="true" />
                  {t("turn")}
                </Button>
              )}
              {/* Last, so that it stays under the pointer as the others change. */}
              {model.seats.length > 0 ? (
                <Button
                  type="button"
                  variant="scene"
                  aria-pressed={seat !== null}
                  onClick={() => sit(seat ? null : (model.seats[0] ?? null))}
                >
                  <IconArmchair aria-hidden="true" />
                  {t("seats.sit")}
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
                <Button type="button" variant="scene" onClick={retry}>
                  {t("retry")}
                </Button>
              </>
            ) : (
              <>
                <p>
                  {load.percent === null
                    ? t("loading")
                    : t("progress", { percent: load.percent })}
                </p>
                <div className="bg-foreground/15 h-1 w-64 overflow-hidden rounded-full">
                  <div
                    className="bg-selected h-full transition-[width] duration-150"
                    style={{ width: `${load.percent ?? 0}%` }}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {groups.length > 0 ? (
        <div className="bg-background text-foreground">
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
