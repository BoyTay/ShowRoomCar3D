import { expect, test, type Page } from "@playwright/test";
import { enterHall } from "./helpers/hall";

const enter = (page: Page) =>
  page.getByRole("button", { name: "Vào showroom" });
const gate = (page: Page, at: string) => page.locator(`[data-gate="${at}"]`);

test("Hero bằng hai ngôn ngữ", async ({ page }) => {
  for (const [path, title, tagline, button, link] of [
    [
      "/",
      "Nghệ thuật cầm lái.",
      "Khám phá hành trình tiếp theo của bạn.",
      "Vào showroom",
      "Xem danh sách xe",
    ],
    [
      "/en",
      "The Art of Driving.",
      "Discover Your Next Journey.",
      "Enter showroom",
      "Explore cars",
    ],
  ] as const) {
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText(title);
    await expect(heading).toContainText(tagline);
    await expect(page.getByRole("button", { name: button })).toBeInViewport();
    await expect(
      page.getByRole("link", { name: link }).first(),
    ).toHaveAttribute("href", /\/cars$/);
  }
});

test("bước vào showroom: đi hết đường vào sảnh", async ({ page }) => {
  await page.goto("/");
  await expect(gate(page, "outside")).toHaveCount(1);
  // Outside there is nothing of the hall to use yet.
  await expect(page.getByRole("button", { name: "Chế độ 2D" })).toHaveCount(0);
  await expect(page.locator(".hero-bar[data-done]")).toHaveCount(1, {
    timeout: 20_000,
  });
  await enter(page).click();
  await expect(gate(page, "entering")).toHaveCount(1);
  await expect(enter(page)).toBeHidden();

  await expect(gate(page, "inside")).toHaveCount(1, { timeout: 25_000 });
  await expect(page.getByRole("button", { name: "Bỏ qua" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Chế độ 2D" })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Sảnh trưng bày 3D" }),
  ).toBeFocused();
  // The cover over the change is gone again.
  await expect(page.locator(".hall-veil[data-on]")).toHaveCount(0);
});

test("đã vào sảnh thì quay lại trang chủ vẫn ở trong sảnh", async ({
  page,
}) => {
  await page.goto("/");
  await enterHall(page);
  await page.getByRole("link", { name: "Xe đang bán" }).first().click();
  await expect(page).toHaveURL(/\/cars$/);
  await page.getByRole("link", { name: "Sảnh 3D" }).first().click();
  await expect(gate(page, "inside")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Chế độ 2D" })).toBeVisible();
});

test("giảm chuyển động: vào sảnh ngay, không có cảnh đi vào", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".hero-bar[data-done]")).toHaveCount(1, {
    timeout: 20_000,
  });
  await enter(page).click();
  await expect(gate(page, "inside")).toHaveCount(1, { timeout: 4_000 });
});

test("điện thoại: hai nút nằm gọn trong màn hình đầu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  for (const target of [
    enter(page),
    page.getByRole("link", { name: "Xem danh sách xe" }).first(),
  ]) {
    await expect(target).toBeInViewport({ ratio: 1 });
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
