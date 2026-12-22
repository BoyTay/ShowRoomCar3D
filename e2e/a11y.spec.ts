import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { GUEST_A, signIn, STAFF } from "./helpers/supabase";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test("/cars không có lỗi truy cập", async ({ page }) => {
  await page.goto("/cars");
  await expect(page.getByRole("article")).toHaveCount(5);
  await expectNoViolations(page);
});

test("trang chi tiết xe không có lỗi truy cập", async ({ page }) => {
  await page.goto("/cars/solvane-aria-gt-2025");
  await expect(
    page.getByRole("heading", { level: 1, name: /Solvane Aria GT/ }),
  ).toBeVisible();
  await expectNoViolations(page);
});

test("/account/favorites không có lỗi truy cập", async ({ page }) => {
  await signIn(page, GUEST_A);
  await page.goto("/account/favorites");
  await expect(
    page.getByRole("heading", { level: 1, name: "Xe yêu thích" }),
  ).toBeVisible();
  // Settled state: the list (or its empty message) has replaced the loading text.
  await expect(page.getByText("Đang tải danh sách yêu thích…")).toHaveCount(0);
  await expectNoViolations(page);
});

test("/admin/cars không có lỗi truy cập", async ({ page }) => {
  await signIn(page, STAFF);
  await page.goto("/admin/cars");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoViolations(page);
});

// Every component on both grounds: one place to catch a colour that cannot be read.
test("/admin/components không có lỗi truy cập", async ({ page }) => {
  await signIn(page, STAFF);
  await page.goto("/admin/components");
  await expect(
    page.getByRole("heading", { level: 1, name: "Bộ thành phần" }),
  ).toBeVisible();
  await expectNoViolations(page);
});

test("đầu trang không bị cắt trên điện thoại", async ({ page }) => {
  const header = page.locator("header").first();
  const expectInside = async (last: string) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      const item = header.getByText(last, { exact: true });
      await expect(item).toBeVisible();
      const over = await header.evaluate((el) =>
        Math.max(
          ...[...el.querySelectorAll("a, select, button")].map(
            (e) => e.getBoundingClientRect().right - innerWidth,
          ),
        ),
      );
      expect(over, `${last}, ${width} px`).toBeLessThanOrEqual(0);
    }
  };
  await page.goto("/cars");
  await expectInside("Đăng nhập");
  await signIn(page, STAFF);
  await page.goto("/cars");
  await expectInside("Đăng xuất");
});
