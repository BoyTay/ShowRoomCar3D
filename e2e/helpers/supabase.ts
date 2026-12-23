import { randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/** Local/CI only (supabase/seeds/90_test_users.sql). */
export const SEED_PASSWORD = "Showroom!Test2026";
export const STAFF = "staff@showroom.test";
export const ADMIN = "admin@showroom.test";
export const GUEST_A = "khach.a@showroom.test";

/** Seeded Solvane Aria GT model (supabase/seeds/02_catalog.sql). */
export const SOLVANE_MODEL_ID = "a0000000-0000-4000-8000-000000000001";

/** Privileged client for test set-up and tear-down. Never used to assert behaviour. */
export function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Lower-case letters and digits only, so it is a valid slug part and a safe search term. */
export function randomToken(length = 8) {
  return randomBytes(length).toString("hex").slice(0, length);
}

export async function signIn(page: Page, email: string, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}
