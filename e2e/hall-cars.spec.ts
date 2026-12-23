import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { openHall } from "./helpers/hall";
import { openSettings } from "./helpers/settings";

/** A small model that has the parts the seed's paints colour. */
const GLB = path.join(__dirname, "..", "tests", "fixtures", "glb", "room.glb");
const SOLVANE = "solvane-aria-gt-2025";

const carButtons = (page: Page) =>
  page.locator('button[data-testid^="lobby-car-"]');
const dots = (page: Page) => page.locator(".hall-dot:not([hidden])");
const sound = (page: Page) =>
  page.getByRole("button", { name: "Âm thanh", exact: true });

test.describe("giảm chuyển động", () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

  test("lọc xe theo hãng và bấm điểm chạm trên xe", async ({ page }) => {
    await openHall(page);
    const all = await carButtons(page).count();
    const filter = page.getByLabel("Lọc xe theo hãng");
    await expect(filter).toHaveValue("");

    // One brand: only its cars are listed, and the visitor is taken to one.
    await filter.selectOption("Solvane");
    await expect(page.getByTestId(`lobby-car-${SOLVANE}`)).toBeAttached();
    const names = await carButtons(page).allTextContents();
    expect(names.length).toBeLessThan(all);
    for (const name of names) expect(name).toContain("Solvane");

    // An open car of another brand would contradict the filter: it closes.
    await page.getByTestId(`lobby-car-${SOLVANE}`).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/cars/${SOLVANE}$`));
    await filter.selectOption("Kestralis");
    await expect(page.getByRole("dialog")).toContainText("Kestralis");
    await expect(page).toHaveURL(/\/cars\/.*kestralis/);

    // Back to all cars, and to the view everyone comes in with.
    await filter.selectOption("");
    await expect(carButtons(page)).toHaveCount(all);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Về góc ban đầu" }).click();

    // The dot over a car opens it, and is gone while the visitor is there.
    const dot = dots(page).first();
    await expect(dot).toBeVisible();
    const slug = await dot.getAttribute("data-car");
    await dot.click();
    await expect(page).toHaveURL(new RegExp(`/cars/${slug}$`));
    await expect(page.locator(`.hall-dot[data-car="${slug}"]`)).toBeHidden();
  });

  test("đổi màu sơn trong bảng: giá chênh và link sang phòng 3D", async ({
    page,
  }) => {
    // The seed's cars have no model: the page says they do, the test serves it.
    await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
    await page.route(/:\d+\/$/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(
        'glbUrl\\":null',
        'glbUrl\\":\\"/e2e/car.glb\\"',
      );
      await route.fulfill({ response, body });
    });
    await openHall(page);
    await page.getByTestId(`lobby-car-${SOLVANE}`).focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog");
    await expect(page.getByTestId(`lobby-car-${SOLVANE}`)).toHaveAttribute(
      "data-load",
      "ready",
      { timeout: 20_000 },
    );
    const paints = panel.getByRole("group", { name: "Màu sơn" });
    const room = panel.getByRole("link", { name: "Trải nghiệm 3D" });
    await expect(paints.getByRole("radio")).toHaveCount(3);
    await expect(room).toHaveAttribute("href", `/cars/${SOLVANE}/3d`);

    await paints.getByRole("radio", { name: /Đen bóng/ }).check();
    await expect(paints).toContainText(/Đen bóng, tính thêm 150\.000\.000\s₫/);
    await expect(room).toHaveAttribute("href", /\/3d\?paint=[0-9a-f-]+$/);

    // The arrows choose a paint here; they do not walk to the next car.
    await page.keyboard.press("ArrowLeft");
    await expect(paints).toContainText("Đỏ ruby, đã gồm trong giá xe");
    await expect(page).toHaveURL(new RegExp(`/cars/${SOLVANE}$`));

    // The link takes the chosen paint to the 3D room.
    const ruby = paints.getByRole("radio", { name: /Đỏ ruby/ });
    await expect(room).toHaveAttribute(
      "href",
      `/cars/${SOLVANE}/3d?paint=${await ruby.inputValue()}`,
    );

    // Escape still closes the panel from a paint.
    await ruby.focus();
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  });
});

test("bấm vào nhãn tên xe cũng mở xe đó", async ({ page }) => {
  await openHall(page);
  // The label stays while its list button has the focus.
  await page.locator('button[data-testid^="lobby-car-"]').first().focus();
  await page
    .getByTestId("lobby-label")
    .click({ position: { x: 20, y: 14 }, timeout: 15_000 });
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("âm thanh: tắt sẵn, không tải tệp nào cho tới khi khách bật", async ({
  page,
}) => {
  const files: string[] = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    const [, file] = pathname.split("/site-sound/");
    if (file) files.push(file);
  });
  await openHall(page);
  await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
  expect(files).toEqual([]);

  await sound(page).click();
  await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => [...new Set(files)].sort())
    .toEqual(["click.mp3", "door.mp3", "engine.mp3", "music.mp3"]);

  // The settings hold the same switch, and the choice outlives the visit.
  await openSettings(page);
  const setting = page.getByRole("switch", { name: /Âm thanh sảnh/ });
  await expect(setting).toBeChecked();
  await setting.uncheck();
  await page.keyboard.press("Escape");
  await expect(sound(page)).toHaveAttribute("aria-pressed", "false");
  await sound(page).click();
  await page.reload();
  await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
});
