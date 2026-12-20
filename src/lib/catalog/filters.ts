import { z } from "zod";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type BodyType = Enums["body_type"];
export type FuelType = Enums["fuel_type"];
export type CarCondition = Enums["car_condition"];

export const PAGE_SIZE = 12;
export const MAX_PAGE = 1000;
const MAX_QUERY_LENGTH = 80;

export const CAR_SORTS = [
  "newest",
  "price_asc",
  "price_desc",
  "year_desc",
  "year_asc",
] as const;
export type CarSort = (typeof CAR_SORTS)[number];

export type CarFilters = {
  q?: string;
  brands: string[];
  min?: number;
  max?: number;
  yearFrom?: number;
  yearTo?: number;
  body?: BodyType;
  fuel?: FuelType;
  condition?: CarCondition;
  sort: CarSort;
  page: number;
};

export type RawSearchParams = Record<string, string | string[] | undefined>;

const BRAND_SLUG = /^[a-z0-9-]+$/;

const digits = z
  .string()
  .regex(/^\d{1,15}$/)
  .transform(Number);
const price = digits.pipe(z.number().int().min(0).max(Number.MAX_SAFE_INTEGER));
const year = digits.pipe(z.number().int().min(1900).max(2100));
const page = digits.pipe(z.number().int().min(1));
const bodySchema = z.enum([
  "coupe",
  "convertible",
  "roadster",
  "sedan",
  "suv",
  "hatchback",
]);
const fuelSchema = z.enum(["petrol", "diesel", "hybrid", "electric"]);
const conditionSchema = z.enum(["new", "used"]);
const sortSchema = z.enum(CAR_SORTS);

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseOne<T>(
  schema: z.ZodType<T>,
  value: string | string[] | undefined,
): T | undefined {
  const raw = first(value);
  if (raw === undefined) return undefined;
  const result = schema.safeParse(raw.trim());
  return result.success ? result.data : undefined;
}

/** Reads catalog filters from URL params; invalid params are dropped, never thrown. */
export function parseCarFilters(sp: RawSearchParams): CarFilters {
  const filters: CarFilters = {
    brands: [],
    sort: parseOne(sortSchema, sp.sort) ?? "newest",
    page: Math.min(parseOne(page, sp.page) ?? 1, MAX_PAGE),
  };

  const q = first(sp.q)?.trim().slice(0, MAX_QUERY_LENGTH).trim();
  if (q) filters.q = q;

  const rawBrands = Array.isArray(sp.brand)
    ? sp.brand
    : sp.brand !== undefined
      ? [sp.brand]
      : [];
  filters.brands = [
    ...new Set(
      rawBrands.map((b) => b.trim()).filter((b) => BRAND_SLUG.test(b)),
    ),
  ];

  const min = parseOne(price, sp.min);
  const max = parseOne(price, sp.max);
  if (min === undefined || max === undefined || min <= max) {
    if (min !== undefined) filters.min = min;
    if (max !== undefined) filters.max = max;
  }

  const yearFrom = parseOne(year, sp.yearFrom);
  const yearTo = parseOne(year, sp.yearTo);
  if (yearFrom !== undefined) filters.yearFrom = yearFrom;
  if (yearTo !== undefined) filters.yearTo = yearTo;

  const body = parseOne(bodySchema, sp.body);
  const fuel = parseOne(fuelSchema, sp.fuel);
  const condition = parseOne(conditionSchema, sp.condition);
  if (body) filters.body = body;
  if (fuel) filters.fuel = fuel;
  if (condition) filters.condition = condition;

  return filters;
}

/** Query string (no leading "?") for pagination/sort links; defaults are omitted. */
export function toSearchParams(
  f: CarFilters,
  patch: Partial<CarFilters> = {},
): string {
  const m: CarFilters = { ...f, ...patch };
  const p = new URLSearchParams();
  if (m.q) p.set("q", m.q);
  for (const b of m.brands) p.append("brand", b);
  if (m.min !== undefined) p.set("min", String(m.min));
  if (m.max !== undefined) p.set("max", String(m.max));
  if (m.yearFrom !== undefined) p.set("yearFrom", String(m.yearFrom));
  if (m.yearTo !== undefined) p.set("yearTo", String(m.yearTo));
  if (m.body) p.set("body", m.body);
  if (m.fuel) p.set("fuel", m.fuel);
  if (m.condition) p.set("condition", m.condition);
  if (m.sort !== "newest") p.set("sort", m.sort);
  if (m.page > 1) p.set("page", String(m.page));
  return p.toString();
}
