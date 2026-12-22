import { expect, test } from "@playwright/test";
import { adminClient, GUEST_A, SEED_PASSWORD } from "./helpers/supabase";

test("khách lọc và xem chi tiết", async ({ page }) => {
  await page.goto("/cars");
  await expect(page.getByRole("article")).toHaveCount(5);

  await page.getByRole("checkbox", { name: "Kestralis" }).check();
  await page.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(page).toHaveURL(/[?&]brand=kestralis(&|$)/);
  await expect(page.getByRole("article")).toHaveCount(1);

  await page.getByRole("link", { name: /Kestralis K9/ }).click();
  await expect(page).toHaveURL(/\/cars\/kestralis-k9-2024$/);
  await expect(
    page.getByRole("region", { name: "Thông số chính" }).getByText("510 hp"),
  ).toBeVisible();
  // The seed has no GLB, so there is no 3D viewer to open.
  await expect(page.getByRole("link", { name: "Trải nghiệm 3D" })).toHaveCount(
    0,
  );
});

// Matches the hero <img>: the only one with fetchpriority="high" on the page.
const HERO_IMG = /<img[^>]*fetchpriority="high"/i;

test("xe đã công khai: ảnh hero nằm sẵn trong HTML đầu tiên", async ({
  request,
}) => {
  const response = await request.get("/cars/solvane-aria-gt-2025");
  // A static shell with the personal parts postponed. Not x-nextjs-prerender:
  // Next only sets that on the build's own copy, so it is gone once the page has
  // revalidated (a minute after the build), though the shell is still cached.
  expect(response.headers()["x-nextjs-postponed"]).toBe("1");
  const html = await response.text();
  const hero = html.search(HERO_IMG);
  expect(hero).toBeGreaterThan(-1);
  expect(html).toContain("Solvane Aria GT");
  expect(html).not.toContain("@react-three");
  // The personal parts (favourite heart, currency line) stream in afterwards, as
  // hidden "S:" segments; the hero must come before the first of them.
  const streamed = html.indexOf('id="S:');
  expect(streamed).toBeGreaterThan(-1);
  expect(hero).toBeLessThan(streamed);
});

test("điện thoại: mở bảng lọc, sắp xếp và bỏ từng điều kiện", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/cars");
  await expect(page.getByRole("article")).toHaveCount(5);
  await expect(
    page.getByRole("article").filter({ hasText: "Kestralis K9" }),
  ).toContainText("510 hp");

  const filters = page.getByRole("search");
  await expect(filters).toBeHidden();
  const open = page.getByRole("button", { name: "Lọc xe" });
  await open.click();
  await expect(filters).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(filters).toBeHidden();
  await expect(open).toBeFocused();

  await open.click();
  await filters.getByRole("checkbox", { name: "Kestralis" }).check();
  await filters.getByRole("checkbox", { name: "Talvik" }).check();
  await filters.getByRole("button", { name: "Lọc", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(2);

  // Sorting keeps the filters.
  await page.getByLabel("Sắp xếp").selectOption("price_asc");
  await expect(page).toHaveURL(/brand=kestralis.*sort=price_asc/);
  await expect(page.getByRole("article").first()).toContainText("Talvik");

  await page.getByRole("link", { name: "Bỏ lọc Talvik" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page).toHaveURL(/\?brand=kestralis&sort=price_asc$/);
});

test("tham số lọc sai không làm hỏng trang", async ({ page }) => {
  const response = await page.goto("/cars?page=abc&sort=drop&min=9&max=1");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("article")).toHaveCount(5);
});

test.describe("đổi tiền tệ", () => {
  let rateId: string;

  test.beforeAll(async () => {
    // A fresh rate: the seeded one goes stale after 72 hours and is then ignored.
    const { data, error } = await adminClient()
      .from("exchange_rates")
      .insert({
        currency: "USD",
        rate_per_vnd: 0.00004,
        fetched_at: new Date().toISOString(),
        source: "e2e",
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    rateId = data!.id;
  });

  test.afterAll(async () => {
    const { error } = await adminClient()
      .from("exchange_rates")
      .delete()
      .eq("id", rateId);
    expect(error).toBeNull();
  });

  test("giá quy đổi kèm nguồn, giữ khi tải lại và khi đổi ngôn ngữ", async ({
    page,
  }) => {
    await page.goto("/cars");
    // The header switcher is first a disabled placeholder while it streams in.
    // With cacheComponents Next keeps the previous route (here the other locale)
    // mounted but hidden after a navigation, so only match the visible switcher.
    const currency = page.locator(
      'select[name="currency"]:visible:not([disabled])',
    );
    await currency.selectOption("USD");
    // Intl puts a no-break space before "US$" in Vietnamese; \s matches it.
    await expect(page.getByText(/≈\s[\d.]+\sUS\$/).first()).toBeVisible();
    await expect(page.getByText(/tham khảo/).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Rates By Exchange Rate API" }),
    ).toBeVisible();

    await page.reload();
    await expect(currency).toHaveValue("USD");
    await expect(page.getByText(/≈\s[\d.]+\sUS\$/).first()).toBeVisible();

    await page.getByRole("banner").getByLabel("Ngôn ngữ").selectOption("en");
    await expect(page).toHaveURL(/\/en\/cars$/);
    await expect(currency).toHaveValue("USD");
    await expect(page.getByText(/≈ \$/).first()).toBeVisible();
    await expect(page.getByText(/approx\./).first()).toBeVisible();
  });
});

test.describe("yêu thích", () => {
  const clearFavourites = async () => {
    const admin = adminClient();
    const { data: user } = await admin
      .from("profiles")
      .select("id")
      .eq("email", GUEST_A)
      .single();
    const { error } = await admin
      .from("favorites")
      .delete()
      .eq("user_id", user!.id);
    expect(error).toBeNull();
  };

  test.beforeEach(clearFavourites);
  test.afterAll(clearFavourites);

  test("khách phải đăng nhập, rồi thêm và bỏ yêu thích", async ({ page }) => {
    await page.goto("/cars");
    await page
      .getByRole("button", { name: "Thêm Solvane Aria GT vào yêu thích" })
      .click();
    await expect(page).toHaveURL(/\/login\?next=%2Fcars/);

    await page.getByLabel("Email").fill(GUEST_A);
    await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/cars$/);

    await page
      .getByRole("button", { name: "Thêm Solvane Aria GT vào yêu thích" })
      .click();
    await expect(
      page.getByRole("button", { name: "Bỏ Solvane Aria GT khỏi yêu thích" }),
    ).toHaveAttribute("aria-pressed", "true");

    await page.goto("/account/favorites");
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: /Solvane Aria GT/ }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Bỏ Solvane Aria GT khỏi yêu thích" })
      .click();
    await expect(page.getByText("Bạn chưa có xe yêu thích nào.")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });
});
