import { expect, test } from "@playwright/test";
import { openSettings } from "./helpers/settings";

/** Notes the names of the parts the browser animates, page change by page change. */
const WATCH = `
  window.__moves = [];
  const start = document.startViewTransition?.bind(document);
  if (start) document.startViewTransition = (options) => {
    const transition = start(options);
    transition.ready.then(() => window.__moves.push(
      document.getAnimations().map((a) => a.effect.pseudoElement ?? "").filter(Boolean),
    ), () => {});
    return transition;
  };
`;

const moves = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __moves: string[][] }).__moves);

test("ảnh xe phóng từ thẻ ra trang chi tiết, tắt được trong Cài đặt", async ({
  page,
}) => {
  await page.addInitScript(WATCH);
  // The photo can only grow into a page that is already here: let it load.
  await page.goto("/cars", { waitUntil: "networkidle" });
  const link = page.getByRole("link", { name: /Kestralis K9/ });
  await link.hover();
  await link.click();
  await expect(page).toHaveURL(/\/cars\/kestralis-k9-2024$/);
  await expect
    .poll(async () => (await moves(page)).flat().join(" "))
    .toContain("::view-transition-group(car-photo-kestralis-k9-2024)");

  // Less motion: kept after a reload, and nothing moves any more.
  await page.goto("/cars");
  let settings = await openSettings(page);
  await settings.getByRole("switch", { name: /Giảm chuyển động/ }).check();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "less");
  settings = await openSettings(page);
  await expect(
    settings.getByRole("switch", { name: /Giảm chuyển động/ }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: /Kestralis K9/ }).click();
  await expect(page).toHaveURL(/\/cars\/kestralis-k9-2024$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Kestralis",
  );
  expect((await moves(page)).flat()).toEqual([]);
});
