import { createStore } from "zustand/vanilla";

export type GatePhase = "outside" | "entering" | "inside";

export type GateState = {
  phase: GatePhase;
  /** The button was pressed before the building was drawn: go in once it is. */
  wanted: boolean;
  /** The 3D building is on screen. */
  drawn: boolean;
  /** Covers the picture while the building makes way for the hall. */
  veil: boolean;
  /** How much of the 3D scene has arrived, 0 to 1. */
  progress: number;
  enter(): void;
  /** The building was drawn for the first time (or its canvas went away). */
  setDrawn(drawn: boolean): void;
  setVeil(veil: boolean): void;
  setProgress(progress: number): void;
  /** Straight into the hall: the end of the walk, "Skip", a car's own link. */
  arrive(): void;
  /** The 3D hall is not shown: nothing to wait for. */
  leave3d(): void;
};

/**
 * Where the visitor stands: on the forecourt, on the way in, or in the hall.
 * One per page load, not one per hall, because the buttons in the hero are not
 * inside the hall's component, and because someone who has been in once comes
 * back into the hall and not out on the forecourt.
 */
export const gate = createStore<GateState>()((set, get) => ({
  phase: "outside",
  wanted: false,
  drawn: false,
  veil: false,
  progress: 0,
  enter() {
    if (get().phase !== "outside") return;
    if (get().drawn) set({ phase: "entering", wanted: false });
    else set({ wanted: true });
  },
  setDrawn(drawn) {
    set({ drawn });
    if (drawn && get().wanted) get().enter();
  },
  setVeil: (veil) => set({ veil }),
  setProgress: (progress) => set({ progress }),
  arrive: () => set({ phase: "inside", wanted: false, veil: true }),
  leave3d: () =>
    set({ phase: "inside", wanted: false, drawn: false, veil: false }),
}));
