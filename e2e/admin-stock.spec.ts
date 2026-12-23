import { expect, test, type Page } from "@playwright/test";
import { adminClient, signIn, STAFF } from "./helpers/supabase";

/** Which seeded car stands where, straight from the database. */
async function hall() {
  const { data, error } = await adminClient()
    .from("showroom_slots")
    .select("spot, cars(slug)")
    .not("spot", "is", null)
    .order("spot");
  expect(error).toBeNull();
  return data;
}

const undo = async (page: Page) => {
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(page.getByText("Đã hoàn tác.")).toBeVisible();
};

test.describe("ẩn hiện xe", () => {
  // Seeded cars have no photo, and a car without a cover cannot be shown again.
  const url = "/media/cars/e2e-stock/cover.webp";
  let id: string;

  test.beforeAll(async () => {
    const db = adminClient();
    const car = await db
      .from("cars")
      .update({ thumbnail_url: url, is_published: true })
      .eq("slug", "merovic-nox-2024")
      .select("id")
      .single();
    expect(car.error).toBeNull();
    id = car.data!.id;
    const media = await db
      .from("car_media")
      .insert({ car_id: id, type: "image", url });
    expect(media.error).toBeNull();
  });

  test.afterAll(async () => {
    const db = adminClient();
    await db.from("car_media").delete().eq("car_id", id).eq("url", url);
    await db
      .from("cars")
      .update({ thumbnail_url: null, is_published: true })
      .eq("id", id);
  });

  test("danh sách xe: ẩn xe tại chỗ rồi hoàn tác", async ({
    page,
    request,
  }) => {
    await signIn(page, STAFF);
    await page.goto("/admin/cars");
    await page.getByRole("searchbox").fill("nox 2024");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/q=nox/);
    await expect(page.getByRole("row", { name: /Merovic Nox/ })).toBeVisible();

    const shown = page.getByRole("switch", { name: /Merovic Nox/ });
    await expect(shown).toBeChecked();
    await shown.click();
    await expect(
      page.getByText("Đã ẩn Merovic Nox 2024 khỏi trang khách."),
    ).toBeVisible();
    const guest = async () =>
      (await request.get("/cars/merovic-nox-2024")).text();
    expect(await guest()).toMatch(/<meta name="robots" content="noindex/);

    // The way back works from a list that no longer has the car.
    await page.getByRole("link", { name: /^Đang hiện/ }).click();
    await expect(page.getByText("Không có xe nào ở mục này.")).toBeVisible();
    await undo(page);
    await expect(shown).toBeChecked();
    expect(await guest()).toContain("Merovic Nox");
  });
});

test("sảnh trưng bày: đổi chỗ, để trống và hoàn tác", async ({ page }) => {
  await signIn(page, STAFF);
  const before = await hall();
  await page.goto("/admin/hall");
  const taken = page.locator("[data-spot][aria-label*='đang có']");
  const first = taken.first();
  const label = (await first.getAttribute("aria-label"))!;
  await first.click();

  // A car from another place trades with the one standing here.
  await page
    .getByRole("button", { name: /Đang ở chỗ [TL]\d/ })
    .first()
    .click();
  await expect(page.getByText(/^Đã đổi chỗ /)).toBeVisible();
  await expect(first).not.toHaveAttribute("aria-label", label);
  expect(await hall()).not.toEqual(before);
  await undo(page);
  await expect(first).toHaveAttribute("aria-label", label);
  expect(await hall()).toEqual(before);

  await page.getByRole("button", { name: /^Để trống/ }).click();
  await expect(page.getByText(/^Đã để trống chỗ /)).toBeVisible();
  expect(await hall()).toHaveLength(before!.length - 1);
  await undo(page);
  expect(await hall()).toEqual(before);
});

test("trang quản trị có khung riêng, vừa màn hình điện thoại", async ({
  page,
}) => {
  await signIn(page, STAFF);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ["/admin", "/admin/cars", "/admin/hall"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The site's own header and footer stay out.
    await expect(page.getByRole("contentinfo")).toBeHidden();
    await expect(page.getByRole("navigation", { name: "Chính" })).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      path,
    ).toBeLessThanOrEqual(0);
  }
  // They are back on the public pages.
  await page.getByRole("link", { name: "Hiếu Phan, về trang khách" }).click();
  await expect(page.getByRole("banner")).toBeVisible();
});
