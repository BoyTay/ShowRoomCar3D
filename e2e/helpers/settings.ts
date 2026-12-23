import type { Page } from "@playwright/test";

/** Opens the header's settings panel (from 1024 px up). */
export async function openSettings(page: Page) {
  await page
    .getByRole("banner")
    .getByRole("button", { name: /cài đặt|settings/i })
    .click();
  return page.getByRole("dialog", { name: /^(Cài đặt|Settings)$/ });
}

/** Picks a currency in the panel and closes it. */
export async function chooseCurrency(page: Page, code: string) {
  const settings = await openSettings(page);
  await settings.getByRole("radio", { name: code }).check();
  await page.keyboard.press("Escape");
}

/** Picks a language in the panel, which leads to the page in that language. */
export async function chooseLanguage(page: Page, name: string) {
  const settings = await openSettings(page);
  await settings.getByRole("radio", { name }).click();
}
