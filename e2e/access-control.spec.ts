import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import {
  adminClient,
  SOLVANE_MODEL_ID,
  GUEST_A,
  randomToken,
  signIn,
  STAFF,
} from "./helpers/supabase";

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

test("khách thường vào /admin/cars thấy trang 404", async ({ page }) => {
  await signIn(page, GUEST_A);
  await page.goto("/admin/cars");
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy trang" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Thêm xe" })).toHaveCount(0);
});

test.describe("xe đang ẩn", () => {
  const slug = `e2e-hidden-${randomToken()}`;
  // Unique to this car, so the raw-HTML check can't be fooled by UI strings
  // (the draft notice text ships to every client in the i18n messages).
  const secret = `hidden-marker-${randomToken()}`;

  test.beforeAll(async () => {
    const { error } = await adminClient()
      .from("cars")
      .insert({
        model_id: SOLVANE_MODEL_ID,
        slug,
        year: 2024,
        price: 10_000_000_000,
        condition: "new",
        fuel_type: "petrol",
        mileage_km: 0,
        description: { vi: secret, en: secret },
        is_published: false,
      });
    expect(error).toBeNull();
  });

  test.afterAll(async () => {
    await adminClient().from("cars").delete().eq("slug", slug);
  });

  // Hidden cars are a soft 404 under cacheComponents (HTTP 200), so assert on the page, not the status.
  test("khách thấy 404 và không lộ thông tin", async ({ page }) => {
    await page.goto(`/cars/${slug}`);
    await expect(
      page.getByRole("heading", { name: "Không tìm thấy trang" }),
    ).toBeVisible();
    await expect(page.getByText("Bản nháp, chưa công khai")).toHaveCount(0);
    await expect(page.getByText("Solvane Aria GT")).toHaveCount(0);
    await expect(
      page.locator('meta[name="robots"][content="noindex"]').first(),
    ).toBeAttached();
  });

  test("HTML thô của khách không chứa dữ liệu xe ẩn", async ({ request }) => {
    const html = await (await request.get(`/cars/${slug}`)).text();
    expect(html).not.toContain("Solvane Aria GT");
    expect(html).not.toContain(secret);
    expect(html).not.toMatch(/<img[^>]*fetchpriority="high"/i);
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });

  test("nhân viên xem được bản nháp", async ({ page }) => {
    await signIn(page, STAFF);
    await page.goto(`/cars/${slug}`);
    await expect(
      page.getByRole("heading", { name: /Solvane Aria GT/ }),
    ).toBeVisible();
    await expect(page.getByText("Bản nháp, chưa công khai")).toBeVisible();
  });
});
