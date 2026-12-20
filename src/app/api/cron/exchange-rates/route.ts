import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/cron";
import { serverEnv } from "@/lib/env.server";
import type { Currency } from "@/lib/money";
import { openErApiSource } from "@/lib/rates/open-er-api";
import { createAdminSupabase } from "@/lib/supabase/admin";

type ForeignCurrency = Exclude<Currency, "VND">;

const KNOWN: readonly ForeignCurrency[] = ["USD", "EUR"];

function isForeign(value: unknown): value is ForeignCurrency {
  return (
    typeof value === "string" && (KNOWN as readonly string[]).includes(value)
  );
}

/** `app_settings.display_currencies`, keeping known foreign codes; USD + EUR when unusable. */
function currenciesFromSetting(value: unknown): ForeignCurrency[] {
  if (!Array.isArray(value)) return [...KNOWN];
  const wanted = [...new Set(value.filter(isForeign))];
  return wanted.length > 0 ? wanted : [...KNOWN];
}

/**
 * Daily rate refresh from GitHub Actions. Stores "units of currency per 1 VND"
 * for each display currency; the shop only ever shows these as approximations.
 */
export async function POST(request: Request) {
  if (!verifyCronSecret(request, serverEnv().CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const db = createAdminSupabase();
  const setting = await db
    .from("app_settings")
    .select("value")
    .eq("key", "display_currencies")
    .maybeSingle();
  const currencies = currenciesFromSetting(
    setting.error ? null : setting.data?.value,
  );

  const source = openErApiSource();
  let quotes;
  try {
    quotes = await source.fetchRates(currencies);
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }

  const fetchedAt = new Date().toISOString();
  const { error } = await db.from("exchange_rates").insert(
    quotes.map((quote) => ({
      currency: quote.currency,
      rate_per_vnd: quote.ratePerVnd,
      fetched_at: fetchedAt,
      source: source.name,
    })),
  );
  if (error) return NextResponse.json({ ok: false }, { status: 503 });

  return NextResponse.json({
    ok: true,
    inserted: quotes.length,
    source: source.name,
  });
}
