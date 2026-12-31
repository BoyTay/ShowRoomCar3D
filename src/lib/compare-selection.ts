"use client";

import { useSyncExternalStore } from "react";
import { MAX_COMPARE } from "@/lib/compare";

export type ComparedCar = { slug: string; name: string };

const KEY = "compare";
const NONE: readonly ComparedCar[] = [];

const listeners = new Set<() => void>();
/** Stands in where the browser keeps nothing (private mode, storage full). */
let memory: string | null = null;
let stored = true;
let last: { raw: string | null; cars: readonly ComparedCar[] } = {
  raw: null,
  cars: NONE,
};

function readRaw(): string | null {
  if (!stored) return memory;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

function isCar(value: unknown): value is ComparedCar {
  const car = value as Partial<ComparedCar> | null;
  return typeof car?.slug === "string" && typeof car.name === "string";
}

function parse(raw: string | null): readonly ComparedCar[] {
  if (!raw) return NONE;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter(isCar).slice(0, MAX_COMPARE)
      : NONE;
  } catch {
    return NONE;
  }
}

/** The cars picked for comparing. The same array until the choice changes. */
export function comparedCars(): readonly ComparedCar[] {
  const raw = readRaw();
  if (raw !== last.raw) last = { raw, cars: parse(raw) };
  return last.cars;
}

export function setCompared(cars: readonly ComparedCar[]) {
  const raw = cars.length > 0 ? JSON.stringify(cars) : null;
  memory = raw;
  try {
    if (raw) localStorage.setItem(KEY, raw);
    else localStorage.removeItem(KEY);
    stored = true;
  } catch {
    stored = false;
  }
  for (const listener of listeners) listener();
}

export function removeCompared(slug: string) {
  setCompared(comparedCars().filter((car) => car.slug !== slug));
}

/** Adds the car, or takes it out again. A full list stays as it is. */
export function toggleCompared({ slug, name }: ComparedCar) {
  const cars = comparedCars();
  if (cars.some((car) => car.slug === slug)) removeCompared(slug);
  else if (cars.length < MAX_COMPARE) setCompared([...cars, { slug, name }]);
}

function subscribe(onChange: () => void): () => void {
  addEventListener("storage", onChange);
  listeners.add(onChange);
  return () => {
    removeEventListener("storage", onChange);
    listeners.delete(onChange);
  };
}

export function useComparedCars(): readonly ComparedCar[] {
  return useSyncExternalStore(subscribe, comparedCars, () => NONE);
}
