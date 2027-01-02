"use client";

import { useFrame, useThree } from "@react-three/fiber";
import {
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  type RefObject,
} from "react";
import type { PerspectiveCamera } from "three";
import { useStore } from "zustand";
import type { StoreApi } from "zustand/vanilla";
import { gate } from "@/lib/lobby/gate";
import { ofBrand } from "@/lib/lobby/brands";
import { bySight, floorOf, type Floor } from "@/lib/lobby/spots";
import type { LoadState } from "@/lib/lobby/types";
import {
  flightSeconds,
  floorOfView,
  floorPose,
  spotPose,
  wayBetween,
  type HallView,
} from "@/lib/lobby/view";
import { WALK_SECONDS } from "@/lib/lobby/walk";
import { usePrefersReducedMotion } from "@/lib/reduced-motion";
import { progressRatio } from "../glb-loader";
import { hideLabel, showLabel } from "../car-label";
import { useLobby, useLobbyStore, type LobbyState } from "../lobby-store";
import { applyPerformanceFallback } from "../performance";
import { RegistryContext } from "../registry";
import { carFrame, useHallActions } from "../use-hall-actions";
import { createFacade, type Facade as Scene } from "./create-facade";
import { createPace } from "./pace";
import type { Stand } from "./visitor";

/** After a pause (another tab, scrolled away) this is not one long frame. */
const LONGEST_FRAME = 0.5;
/** A press that moved further than this many pixels was a drag. */
const CLICK_SLOP = 6;
/** Degrees of the lens per press of + or -, and per pixel of a pinch. */
const ZOOM_STEP = 6;
const PINCH = 0.09;
/** Phones pin the label above the row of cars: this far from the bottom. */
const DOCK = 220;
/** The label stands this far above the car's dot. */
const DOT_GAP = 26;

/** `loading` for as long as a model may still come, "none" when none will. */
function progressOf(load: LoadState | undefined, glb: string | null) {
  if (!glb || load?.status === "error") return "none" as const;
  return load?.status === "loading"
    ? (progressRatio(load.loaded, load.total) ?? 0)
    : 0;
}

/** The mouse points at `slug` now: its label, and the hand as the cursor. */
function pointAt(
  store: StoreApi<LobbyState>,
  pointed: RefObject<string | null>,
  slug: string | null,
) {
  if (slug === pointed.current) return;
  if (slug) showLabel(store, slug);
  else if (pointed.current) hideLabel(store, pointed.current);
  pointed.current = slug;
  document.body.style.cursor = slug ? "pointer" : "";
}

/** The part of the picture where a car's dot is shown: this far from the edge. */
const DOT_EDGE = 24;

/**
 * The showroom: the building the visitor sees first, the walk into it, and the
 * hall. It takes over the drawing (a positive frame priority), and the hand:
 * drag to look around or go around a car, click a car to open it.
 */
export function Facade({
  measure,
  still,
  labelRef,
  dotsRef,
  onSlow,
  onStill,
}: {
  /** Watch the frame rate and make the picture cheaper when it is low. */
  measure: boolean;
  /** Draw only when something changed, and jump instead of flying. */
  still: boolean;
  /** Follows the car that is pointed at. */
  labelRef: RefObject<HTMLDivElement | null>;
  /** One dot for each car, kept over its roof. */
  dotsRef: RefObject<HTMLDivElement | null>;
  /** Fewer pixels, please. False: already at the least. */
  onSlow: () => boolean;
  /** Too slow to move at all. */
  onStill: () => void;
}) {
  const store = useLobbyStore();
  const registry = useContext(RegistryContext);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const steady = useThree((s) => s.frameloop === "always");
  const ratio = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const quality = useLobby((s) => s.quality);
  const cars = useLobby((s) => s.cars);
  const brand = useLobby((s) => s.brand);
  const paint = useLobby((s) => s.paint);
  const load = useLobby((s) => s.load);
  const hovered = useLobby((s) =>
    s.hoveredSlug === s.selectedSlug ? null : s.hoveredSlug,
  );
  const phase = useStore(gate, (s) => s.phase);
  const reduced = usePrefersReducedMotion();
  const { openCar } = useHallActions();
  const scene = useRef<Scene | null>(null);
  const pace = useRef(createPace());
  /** The mouse over the picture, the car it points at, a hand that drags. */
  const mouse = useRef<{ x: number; y: number } | null>(null);
  const pointed = useRef<string | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const facade = createFacade(
      gl,
      camera,
      quality,
      bySight(cars).map((c) => ({
        slug: c.slug,
        spot: c.spot,
        photo: c.thumbnailUrl,
      })),
      invalidate,
    );
    scene.current = facade;
    return () => {
      scene.current = null;
      facade.dispose();
    };
  }, [gl, camera, quality, cars, invalidate]);

  const standAt = useEffectEvent((view: HallView): Stand => {
    if ("car" in view) {
      const frame = carFrame(view.open);
      return {
        pose: spotPose(view.car, frame),
        around: true,
        covered: frame.covered,
      };
    }
    const near = bySight(cars).find((c) => floorOf(c.slot) === view.floor);
    return {
      pose: floorPose(view.floor, size.width / size.height, near?.spot),
      around: false,
      covered: 0,
    };
  });
  const light = useEffectEvent((view: HallView) =>
    scene.current?.light(floorOfView(view), "car" in view ? view.car : null),
  );
  const go = useEffectEvent((view: HallView, smooth: boolean) => {
    const facade = scene.current;
    if (!facade) return;
    const flies = smooth && !still && facade.inside();
    const from: Floor = camera.position.y > 4.8 ? 2 : 1;
    const way = wayBetween(from, floorOfView(view), "car" in view);
    facade.go(
      standAt(view),
      flies ? { way, seconds: flightSeconds(way) } : null,
    );
    light(view);
    store.getState().setCameraMoving(flies);
    pace.current.restart();
    invalidate();
  });

  useEffect(() => {
    scene.current?.resize(size.width, size.height, ratio);
    if (scene.current?.inside()) go(store.getState().view, false);
    pace.current.restart();
    invalidate();
  }, [size, ratio, quality, cars, gl, store, invalidate]);

  useEffect(() => {
    for (const car of cars) {
      const state = load[car.slug];
      const model =
        state?.status === "ready" ? registry?.get(car.slug) : undefined;
      scene.current?.setModel(car.slug, model ?? null);
      scene.current?.setProgress(car.slug, progressOf(state, car.glbUrl));
    }
    invalidate();
  }, [load, registry, quality, cars, gl, invalidate]);

  useEffect(() => {
    scene.current?.only(
      brand === null
        ? null
        : cars.filter((c) => ofBrand(c, brand)).map((c) => c.slug),
    );
    invalidate();
  }, [brand, quality, cars, gl, invalidate]);

  useEffect(() => {
    for (const car of cars) {
      const chosen = car.paints.find((p) => p.id === paint[car.slug]);
      if (chosen)
        scene.current?.paint(car.slug, { [chosen.materialKey]: chosen.hex });
    }
    invalidate();
  }, [paint, quality, cars, gl, invalidate]);

  const follow = useEffectEvent(() => {
    if (scene.current) followLabel(scene.current);
  });

  useEffect(() => {
    if (phase === "entering") {
      if (still) gate.getState().skip();
      else scene.current?.walk();
    }
    if (phase !== "inside") return;
    const s = store.getState();
    go(s.view, false);
    const rig = {
      go,
      turn(dx: number) {
        scene.current?.turn(dx, 0);
        invalidate();
      },
      zoom(dir: 1 | -1) {
        scene.current?.zoom(dir * ZOOM_STEP);
        invalidate();
      },
      sees: (slug: string) => Boolean(scene.current?.above(slug)),
      follow,
    };
    s.setCamera(rig);
    follow();
    return () => {
      const now = store.getState();
      if (now.camera === rig) now.setCamera(null);
      now.setCameraMoving(false);
    };
  }, [phase, still, quality, cars, gl, store, invalidate]);

  // The label and its car change without the camera moving.
  useEffect(() => invalidate(), [hovered, invalidate]);

  // The camera leans with the mouse.
  useEffect(() => {
    if (reduced || still) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      scene.current?.lean(
        (e.clientX / innerWidth) * 2 - 1,
        1 - (e.clientY / innerHeight) * 2,
      );
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      removeEventListener("pointermove", onMove);
      scene.current?.lean(0, 0);
    };
  }, [reduced, still]);

  const click = useEffectEvent((x: number, y: number) => {
    const slug = scene.current?.carAt(x, y);
    if (slug) openCar(slug);
  });

  useEffect(() => {
    if (phase !== "inside") return;
    const canvas = gl.domElement;
    const down = new Map<number, { x: number; y: number }>();
    let travelled = 0;
    const at = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const gap = () => {
      const [a, b] = [...down.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (e.isPrimary) {
        down.clear();
        travelled = 0;
      }
      down.set(e.pointerId, at(e));
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const p = at(e);
      if (e.pointerType === "mouse") mouse.current = p;
      const before = down.get(e.pointerId);
      if (before) {
        const apart = gap();
        down.set(e.pointerId, p);
        travelled += Math.hypot(p.x - before.x, p.y - before.y);
        if (down.size === 2) scene.current?.zoom((gap() - apart) * PINCH);
        else if (travelled >= CLICK_SLOP) {
          dragging.current = true;
          scene.current?.turn(p.x - before.x, p.y - before.y);
        }
      }
      invalidate();
    };
    const release = (e: PointerEvent) => {
      const known = down.delete(e.pointerId);
      if (down.size === 0) dragging.current = false;
      return known;
    };
    const onUp = (e: PointerEvent) => {
      if (!release(e) || travelled >= CLICK_SLOP) return;
      const { x, y } = at(e);
      click(x, y);
    };
    // A dot that slides from under a mouse at rest leaves it over the picture.
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouse.current = at(e);
      invalidate();
    };
    // Heard as "pointerout", which comes before React tells a dot or the label
    // that the mouse is on it. "pointerleave" comes after, and took away the
    // label they had just asked for.
    const onOut = () => {
      mouse.current = null;
      pointAt(store, pointed, null);
      invalidate();
    };
    const listeners = [
      ["pointerenter", onEnter],
      ["pointerdown", onDown],
      ["pointermove", onMove],
      ["pointerup", onUp],
      ["pointercancel", release],
      ["pointerout", onOut],
    ] as const;
    for (const [type, run] of listeners) canvas.addEventListener(type, run);
    return () => {
      for (const [type, run] of listeners)
        canvas.removeEventListener(type, run);
      dragging.current = false;
      mouse.current = null;
      pointAt(store, pointed, null);
    };
  }, [phase, gl, store, invalidate]);

  function followLabel(facade: Scene) {
    const box = labelRef.current;
    const slug = box?.dataset.label;
    if (!box || !slug) return;
    const at = size.width < 768 ? null : facade.above(slug);
    // Kept inside the picture; a car out of sight has its label at the foot.
    const x = at
      ? Math.min(size.width - 130, Math.max(130, at[0]))
      : size.width / 2;
    const y = at ? Math.max(190, at[1] - DOT_GAP) : size.height - DOCK;
    box.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    box.style.visibility = "visible";
  }

  /** A dot over each car in sight, but not over the one the visitor is at. */
  function followDots(facade: Scene) {
    const { view, brand } = store.getState();
    for (const dot of dotsRef.current?.children ?? []) {
      const { car: slug } = (dot as HTMLElement).dataset;
      const car = cars.find((c) => c.slug === slug);
      const here = car && "car" in view && view.car === car.spot;
      const at =
        car && !here && ofBrand(car, brand) ? facade.above(car.slug) : null;
      const seen =
        at !== null &&
        at[0] > DOT_EDGE &&
        at[0] < size.width - DOT_EDGE &&
        at[1] > DOT_EDGE;
      dot.toggleAttribute("hidden", !seen);
      if (seen)
        (dot as HTMLElement).style.setProperty(
          "transform",
          `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`,
        );
    }
  }

  /** The car under the mouse, and everything that stands over the cars. */
  function point(facade: Scene) {
    if (mouse.current && !dragging.current)
      pointAt(store, pointed, facade.carAt(mouse.current.x, mouse.current.y));
    followLabel(facade);
    followDots(facade);
  }

  useFrame((_, delta) => {
    const facade = scene.current;
    if (!facade) return;
    const flew = facade.flying();
    const drew = facade.frame(still ? 0 : Math.min(delta, LONGEST_FRAME));
    // Made anew, for a simpler hall: a slow machine takes many seconds, and the
    // last picture stays until then. Its cars can still be pointed at.
    if (!drew && facade.inside() && gate.getState().drawn) {
      camera.updateMatrixWorld();
      point(facade);
    }
    if (!drew) return;
    if (flew && !facade.flying()) store.getState().setCameraMoving(false);
    const s = gate.getState();
    if (!s.drawn) {
      performance.mark("facade-first-frame");
      s.setDrawn(true);
    }
    if (facade.inside()) {
      if (s.veil) s.setVeil(false);
      point(facade);
    }
    const walked = facade.walked();
    if (walked !== null && !facade.inside()) {
      if (walked > WALK_SECONDS) s.arrive();
      return;
    }
    if (still) {
      // Only a drag draws frames in a row that can be judged.
      if (!dragging.current) return;
      invalidate();
    }
    if (!measure) return;
    const verdict = pace.current.frame(delta, steady);
    if (!verdict) return;
    if (still) {
      if (verdict === "hopeless") applyPerformanceFallback(store);
      return;
    }
    if (verdict === "slow" && onSlow()) return;
    if (store.getState().mode !== "3d") return;
    // Phones and weak graphics keep a still picture; inside, the simpler hall
    // is tried first.
    if (facade.inside() && quality === "high") applyPerformanceFallback(store);
    else onStill();
  }, 1);

  return null;
}
