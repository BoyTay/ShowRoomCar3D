import type { ModeInput } from "@/lib/lobby/mode";
import type { Mode } from "@/lib/lobby/types";
import { MODE_STORAGE_KEY } from "./lobby-store";

function hasWebgl2(): boolean {
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

function savedMode(): Mode | null {
  try {
    const value = localStorage.getItem(MODE_STORAGE_KEY);
    return value === "3d" || value === "2d" ? value : null;
  } catch {
    return null;
  }
}

/** What the browser tells us about the device; read once, after mount. */
export function readDevice(): ModeInput {
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return {
    webgl2: hasWebgl2(),
    saved: savedMode(),
    saveData: nav.connection?.saveData === true,
    deviceMemory: nav.deviceMemory,
    cores: nav.hardwareConcurrency || undefined,
    coarsePointer: matchMedia("(pointer: coarse)").matches,
    viewportWidth: innerWidth,
  };
}
