import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SEED_PASSWORD = "Showroom!Test2026"; // supabase/seeds/90_test_users.sql, local only

test("khách thường không vào được quản trị", async ({ page }) => {
  await page.goto("/account/profile");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount%2Fprofile$/);

  await page.getByLabel("Email").fill("khach.a@showroom.test");
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/profile$/);

  await page.goto("/admin/users");
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy trang" }),
  ).toBeVisible();
  await expect(page.getByText("khach.b@showroom.test")).toHaveCount(0);
  await expect(
    page.locator('meta[name="robots"][content="noindex"]').first(),
  ).toBeAttached();
});

test("khách không đọc được hồ sơ người khác qua API", async () => {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data: auth, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: "khach.a@showroom.test",
      password: SEED_PASSWORD,
    });
  expect(signInError).toBeNull();

  const { data: rows, error } = await supabase
    .from("profiles")
    .select("id, email");
  expect(error).toBeNull();
  expect(rows).toEqual([{ id: auth.user!.id, email: "khach.a@showroom.test" }]);

  const { error: escalation } = await supabase
    .from("profiles")
    .update({ role: "admin" })
    .eq("id", auth.user!.id);
  expect(escalation?.code).toBe("42501");
});

test("đăng nhập không chuyển hướng ra trang ngoài qua next", async ({
  page,
}) => {
  await page.goto("/login?next=/%09/evil.example");
  await page.getByLabel("Email").fill("khach.b@showroom.test");
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/^http:\/\/localhost:3000\//);
  await expect(page).not.toHaveURL(/evil\.example/);
});
