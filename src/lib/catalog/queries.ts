import type { SupabaseClient } from "@supabase/supabase-js";
import { ilikeAnyFilter } from "@/lib/admin/ilike-filter";
import {
  PAGE_SIZE,
  type CarFilters,
  type CarSort,
} from "@/lib/catalog/filters";
import type { Database } from "@/types/database";

type Db = SupabaseClient<Database>;
type Tables = Database["public"]["Tables"];

export type CarCard = Database["public"]["Views"]["car_cards"]["Row"];
export type CarRow = Tables["cars"]["Row"];
export type BrandRow = Tables["brands"]["Row"];
export type CarModelRow = Tables["car_models"]["Row"];
export type CarSpecs = Tables["car_specs"]["Row"];
export type CarMedia = Tables["car_media"]["Row"];

export type CarDetail = {
  car: CarRow;
  brand: BrandRow;
  model: CarModelRow;
  specs: CarSpecs | null;
  media: CarMedia[];
};

const SORTS: Record<
  CarSort,
  { column: "created_at" | "price" | "year"; ascending: boolean }
> = {
  newest: { column: "created_at", ascending: false },
  price_asc: { column: "price", ascending: true },
  price_desc: { column: "price", ascending: false },
  year_desc: { column: "year", ascending: false },
  year_asc: { column: "year", ascending: true },
};

/** PostgREST error code for a range starting past the last row. */
const RANGE_NOT_SATISFIABLE = "PGRST103";

function cardsQuery(db: Db, f: CarFilters, head: boolean) {
  let query = db
    .from("car_cards")
    .select("*", { count: "exact", head })
    .eq("is_published", true);

  const search = f.q ? ilikeAnyFilter(["search_name"], f.q) : null;
  if (search) query = query.or(search);
  if (f.brands.length > 0) query = query.in("brand_slug", f.brands);
  if (f.min !== undefined) query = query.gte("price", f.min);
  if (f.max !== undefined) query = query.lte("price", f.max);
  if (f.yearFrom !== undefined) query = query.gte("year", f.yearFrom);
  if (f.yearTo !== undefined) query = query.lte("year", f.yearTo);
  if (f.body) query = query.eq("body_type", f.body);
  if (f.fuel) query = query.eq("fuel_type", f.fuel);
  if (f.condition) query = query.eq("condition", f.condition);
  return query;
}

/** One page of published cars matching the filters, plus the total match count. */
export async function listCars(
  db: Db,
  f: CarFilters,
): Promise<{ items: CarCard[]; total: number }> {
  const sort = SORTS[f.sort];
  const from = (f.page - 1) * PAGE_SIZE;
  const { data, count, error } = await cardsQuery(db, f, false)
    .order(sort.column, { ascending: sort.ascending })
    .order("slug", { ascending: true })
    .range(from, from + PAGE_SIZE - 1);

  if (error) {
    if (error.code !== RANGE_NOT_SATISFIABLE) throw error;
    // Page is beyond the last row: no items, but the total is still useful.
    const { count: total, error: countError } = await cardsQuery(db, f, true);
    if (countError) throw countError;
    return { items: [], total: total ?? 0 };
  }
  return { items: data ?? [], total: count ?? 0 };
}

/**
 * Full detail for one car. Returns null for unknown slugs and for cars RLS hides
 * from the caller (unpublished cars are invisible to guests and customers).
 */
export async function getCarDetail(
  db: Db,
  slug: string,
): Promise<CarDetail | null> {
  const { data, error } = await db
    .from("cars")
    .select(
      "*, car_models!inner(*, brands!inner(*)), car_specs(*), car_media(*)",
    )
    .eq("slug", slug)
    .order("sort_order", { referencedTable: "car_media", ascending: true })
    .order("created_at", { referencedTable: "car_media", ascending: true })
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { car_models, car_specs, car_media, ...car } = data;
  const { brands, ...model } = car_models;
  return {
    car,
    brand: brands,
    model,
    specs: car_specs ?? null,
    media: car_media,
  };
}

/** Brands for the filter sidebar, alphabetical. */
export async function listFilterBrands(
  db: Db,
): Promise<{ slug: string; name: string }[]> {
  const { data, error } = await db
    .from("brands")
    .select("slug, name")
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
