import { expect, type Page } from "@playwright/test";

/** From the forecourt into the 3D hall, without watching the whole walk. */
export async function enterHall(page: Page) {
  const inside = page.locator('[data-gate="inside"]');
  await page.getByRole("button", { name: /^(Vào|Enter) showroom$/ }).click();
  const skip = page.getByRole("button", { name: /^(Bỏ qua|Skip)$/ });
  await expect(skip.or(inside).first()).toBeAttached({ timeout: 20_000 });
  // The walk may end by itself while the test reaches for the button.
  await skip.click({ timeout: 5_000 }).catch(() => {});
  await expect(inside).toHaveCount(1, { timeout: 20_000 });
  await expect(
    page.locator('[data-testid^="lobby-car-"]').first(),
  ).toBeAttached({ timeout: 15_000 });
}

export async function openHall(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  await enterHall(page);
}
