import type { SupabaseClient } from "@supabase/supabase-js";
import type { Currency } from "@/lib/money";
import type { Database } from "@/types/database";

export type ForeignCurrency = Exclude<Currency, "VND">;

export type DisplayRates = {
  rates: Partial<Record<ForeignCurrency, number>>;
  fetchedAt: string | null;
  stale: boolean;
};

const FOREIGN: readonly ForeignCurrency[] = ["USD", "EUR"];

function isForeign(value: unknown): value is ForeignCurrency {
  return (
    typeof value === "string" && (FOREIGN as readonly string[]).includes(value)
  );
}

/** True when there is no timestamp, it is unparsable, or it is older than `maxHours`. */
export function isStale(
  fetchedAt: string | null,
  now: Date,
  maxHours = 72,
): boolean {
  if (!fetchedAt) return true;
  const time = Date.parse(fetchedAt);
  if (Number.isNaN(time)) return true;
  return now.getTime() - time > maxHours * 3_600_000;
}

/** Latest stored rate per enabled display currency. Stale data yields no rates. */
export async function getDisplayRates(
  db: SupabaseClient<Database>,
  now: Date = new Date(),
): Promise<DisplayRates> {
  const empty: DisplayRates = { rates: {}, fetchedAt: null, stale: true };

  const setting = await db
    .from("app_settings")
    .select("value")
    .eq("key", "display_currencies")
    .maybeSingle();
  if (setting.error || !Array.isArray(setting.data?.value)) return empty;
  const wanted = setting.data.value.filter(isForeign);
  if (wanted.length === 0) return empty;

  const { data, error } = await db
    .from("exchange_rates")
    .select("currency, rate_per_vnd, fetched_at")
    .in("currency", wanted)
    .order("fetched_at", { ascending: false })
    .limit(wanted.length * 20);
  if (error || !data) return empty;

  const rates: DisplayRates["rates"] = {};
  let fetchedAt: string | null = null;
  for (const row of data) {
    if (!isForeign(row.currency) || rates[row.currency] !== undefined) continue;
    const rate = Number(row.rate_per_vnd);
    if (!Number.isFinite(rate) || rate <= 0) continue;
    rates[row.currency] = rate;
    // Rows are newest-first, so the oldest "latest" row is the freshness bound.
    if (fetchedAt === null || row.fetched_at < fetchedAt)
      fetchedAt = row.fetched_at;
  }

  if (isStale(fetchedAt, now)) return { rates: {}, fetchedAt, stale: true };
  return { rates, fetchedAt, stale: false };
}
