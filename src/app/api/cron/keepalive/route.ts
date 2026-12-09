import { NextResponse } from "next/server";
import { verifyCronSecret } from "@/lib/cron";
import { serverEnv } from "@/lib/env.server";
import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Daily ping from GitHub Actions so the free-tier Supabase project is not paused
 * for inactivity. A tiny real query proves the database answers.
 */
export async function POST(request: Request) {
  if (!verifyCronSecret(request, serverEnv().CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { error } = await createAdminSupabase()
    .from("app_settings")
    .select("key")
    .limit(1);
  if (error) return NextResponse.json({ ok: false }, { status: 503 });
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
