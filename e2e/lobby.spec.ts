import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminClient } from "./helpers/supabase";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Names of the published cars that have a slot: what the lobby should list.
 * Read from the database rather than hard-coded, because a local database may
 * carry renamed demo cars instead of the seed (Solvane Aria GT…).
 */
async function hallCarNames(): Promise<string[]> {
  const { data, error } = await adminClient()
    .from("cars")
    .select("car_models(name, brands(name)), showroom_slots!inner(car_id)")
    .eq("is_published", true);
  if (error) throw error;
  // adminClient is untyped; this is the shape the select above returns.
  const rows = (data ?? []) as unknown as {
    car_models: { name: string; brands: { name: string } | null } | null;
  }[];
  const names = rows.map(
    (row) => `${row.car_models?.brands?.name} ${row.car_models?.name}`,
  );
  expect(names.length).toBeGreaterThan(0);
  return names;
}

const grid = (page: Page) =>
  page.getByRole("region", { name: "Xe trong sảnh" }).getByRole("article");

/** Makes the page believe the device has no WebGL 2 (the 2D fallback path). */
async function disableWebgl2(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error -- narrowing the overloads is not worth it in a test stub.
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === "webgl2") return null;
      return original.call(this, type, ...rest);
    };
  });
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

test("trang chủ render HTML trước", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toMatch(/<h1[^>]*>[^<]*Showroom siêu xe 3D/);
  for (const name of await hallCarNames()) expect(html).toContain(name);
  // Nothing of three / R3F in the initial HTML: the 3D bundle loads later.
  expect(html).not.toContain("@react-three");

  // A production build minifies module names, so the check above alone would
  // pass even if three.js leaked into the initial JS. Look inside the scripts
  // the page loads up front for the renderer's class name, which survives
  // minification (it is a runtime-visible identifier in three.js).
  const scriptUrls = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(
    (match) => {
      const src = match[1];
      if (src === undefined)
        throw new Error("script tag without a src capture");
      return src.replaceAll("&amp;", "&");
    },
  );
  expect(scriptUrls.length).toBeGreaterThan(0);
  for (const src of scriptUrls) {
    const script = await request.get(src);
    expect(script.status(), src).toBe(200);
    expect(await script.text(), src).not.toContain("WebGLRenderer");
  }
});

test("WebGL tắt → lưới 2D", async ({ page }) => {
  const names = await hallCarNames();
  await disableWebgl2(page);
  await page.goto("/");
  await expect(
    page.getByText("Thiết bị của bạn không hỗ trợ 3D."),
  ).toBeVisible();
  await expect(grid(page)).toHaveCount(names.length);
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expectNoViolations(page);
});

test("chuyển 3D/2D", async ({ page }) => {
  const names = await hallCarNames();
  await page.goto("/");
  // Headless Chromium must expose WebGL 2 (SwiftShader), or this test is moot.
  expect(
    await page.evaluate(
      () => document.createElement("canvas").getContext("webgl2") !== null,
    ),
  ).toBe(true);

  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  // Screen readers use the DOM grid; the canvas is hidden from them.
  await expect(page.getByTestId("lobby-canvas")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await expectNoViolations(page);

  await page.getByRole("button", { name: "Chế độ 2D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Chế độ 3D" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Chế độ 3D" })).toBeVisible();
  await expect(page.getByTestId("lobby-canvas")).toHaveCount(0);
  await expect(grid(page)).toHaveCount(names.length);
  await expectNoViolations(page);

  await page.getByRole("button", { name: "Chế độ 3D" }).click();
  await expect(page.getByTestId("lobby-canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "Chế độ 2D" })).toBeVisible();
});

test("sảnh sẵn sàng", async ({ page }) => {
  const names = await hallCarNames();
  await page.goto("/");
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  // One hidden marker per car; the local seed has no GLB, so none loads.
  const cars = page.locator('[data-testid^="lobby-car-"]');
  await expect(cars).toHaveCount(names.length);
  for (const car of await cars.all())
    await expect(car).toHaveAttribute("data-load", "idle");
  await expect(page.getByText("Đang chuẩn bị sảnh…")).toBeHidden();
});
