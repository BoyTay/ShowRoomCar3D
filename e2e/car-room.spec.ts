import { readFile } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import {
  blockThreeChunks,
  initialScriptUrls,
  THREE_MARKER,
} from "./helpers/chunks";
import { chooseCurrency } from "./helpers/settings";
import {
  adminClient,
  GUEST_A,
  randomToken,
  SEED_PASSWORD,
  SOLVANE_MODEL_ID,
} from "./helpers/supabase";

const FIXTURES = path.join(__dirname, "..", "tests", "fixtures", "glb");
/** A plain car: no lamps, no doors. */
const GLB = path.join(FIXTURES, "ok.glb");
/** The same with lamps, one door and two seats. */
const GLB_WITH_PARTS = path.join(FIXTURES, "room.glb");
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// A published car of its own, on the seeded Solvane model (3 paints, 3 wheels,
// 3 interiors). Its GLB is served by the test.
const slug = `e2e-room-${randomToken()}`;
const url = `/cars/${slug}/3d`;
let carId: string;

test.beforeAll(async () => {
  const { data, error } = await adminClient()
    .from("cars")
    .insert({
      model_id: SOLVANE_MODEL_ID,
      slug,
      year: 2025,
      price: 12_000_000_000,
      condition: "new",
      fuel_type: "petrol",
      is_published: true,
      glb_url: "cars/e2e/model/room.glb",
      model_license: "CC0-1.0",
      model_author: "E2E",
      model_source_url: "https://example.com/models/e2e",
      model_downloaded_at: "2026-12-01",
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  carId = data!.id;
});

test.afterAll(async () => {
  await adminClient().from("cars").delete().eq("id", carId);
});

const room = (page: Page) => page.getByTestId("car-room");

/** The model is in, and the opening is over (any key ends it). */
async function expectReady(page: Page) {
  await expect(room(page)).toHaveAttribute("data-room-load", "ready", {
    timeout: 20_000,
  });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Bỏ qua" })).toHaveCount(0);
}

test("phòng 3D: đổi màu cập nhật giá tổng, đổi tiền tệ vẫn giữ lựa chọn", async ({
  page,
}) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
  await page.goto(url);
  await expectReady(page);
  const total = page.getByTestId("room-total");
  await expect(total).toHaveText(/12\.000\.000\.000/);

  const paint = page.getByRole("group", { name: /^Màu sơn/ });
  await expect(paint.getByRole("radio", { name: /Đỏ ruby/ })).toBeChecked();
  await paint.getByRole("radio", { name: /Đen bóng/ }).check();
  await expect(total).toHaveText(/12\.150\.000\.000/);

  // The keyboard moves within a group like any radio group.
  await page.keyboard.press("ArrowRight");
  await expect(
    paint.getByRole("radio", { name: /Trắng ngọc trai/ }),
  ).toBeChecked();
  await expect(total).toHaveText(/12\.250\.000\.000/);

  await page
    .getByRole("group", { name: /^Mâm xe/ })
    .getByRole("radio", { name: /Mâm carbon/ })
    .check();
  await expect(total).toHaveText(/12\.900\.000\.000/);

  await chooseCurrency(page, "USD");
  await expect(room(page).getByText(/\$/)).toBeVisible();
  await expect(total).toHaveText(/12\.900\.000\.000/);
  // The refresh streams the metadata again: the title can be gone for a moment.
  await expect(page).toHaveTitle(/Solvane Aria GT/);

  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
});

test("phòng 3D: góc nhìn, tự quay, kéo xe thì dừng", async ({ page }) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
  await page.goto(url);
  await expectReady(page);
  const view = (name: string) =>
    page
      .getByRole("group", { name: "Góc nhìn" })
      .getByRole("button", { name, exact: true });
  const turn = page.getByRole("button", { name: "Tự quay" });

  await expect(view("Nghiêng")).toHaveAttribute("aria-pressed", "true");
  await view("Bên").click();
  await expect(view("Bên")).toHaveAttribute("aria-pressed", "true");
  await expect(view("Nghiêng")).toHaveAttribute("aria-pressed", "false");

  await turn.click();
  await expect(turn).toHaveAttribute("aria-pressed", "true");
  await expect(view("Bên")).toHaveAttribute("aria-pressed", "false");

  const box = (await room(page).locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2);
  await page.mouse.up();
  await expect(turn).toHaveAttribute("aria-pressed", "false");

  await page.getByRole("link", { name: "Thông tin xe" }).click();
  await expect(page).toHaveURL(new RegExp(`/cars/${slug}$`));
});

test("phòng 3D: bật đèn, mở cửa", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  const lights = page.getByRole("button", { name: "Đèn", exact: true });
  const doors = page.getByRole("button", { name: "Cửa", exact: true });
  const canvas = room(page).locator("canvas");

  await expect(lights).toHaveAttribute("aria-pressed", "false");
  await expect(doors).toHaveAttribute("aria-pressed", "false");
  const dark = await canvas.screenshot();
  await lights.click();
  await expect(lights).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(async () => (await canvas.screenshot()).equals(dark))
    .toBe(false);

  // Changing one's mind while the door is still moving.
  await doors.click();
  await doors.click();
  await doors.click();
  await expect(doors).toHaveAttribute("aria-pressed", "true");
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("phòng 3D: ngồi vào xe, nhìn quanh, đổi ghế, ra ngoài", async ({
  page,
}) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  const canvas = room(page).locator("canvas");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const sit = button("Ngồi trong xe");
  const hint = page.getByText("để nhìn quanh.");
  const changes = async (act: () => Promise<void>) => {
    const before = await canvas.screenshot();
    await act();
    await expect
      .poll(async () => (await canvas.screenshot()).equals(before))
      .toBe(false);
  };

  // From the keyboard: the button stays, so the focus does too.
  await sit.focus();
  await page.keyboard.press("Enter");
  await expect(sit).toHaveAttribute("aria-pressed", "true");
  await expect(sit).toBeFocused();
  await expect(button("Ghế lái")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Nghiêng")).toHaveCount(0);
  await expect(button("Tự quay")).toHaveCount(0);
  await expect(hint).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);

  await changes(() => page.keyboard.press("ArrowRight"));
  await expect(hint).toHaveCount(0);
  await button("Ghế khách").click();
  await expect(button("Ghế khách")).toHaveAttribute("aria-pressed", "true");
  await expect(button("Ghế lái")).toHaveAttribute("aria-pressed", "false");
  await changes(async () => {
    const box = (await canvas.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 4 });
    await page.mouse.up();
  });
  await expect(button("Ghế khách")).toHaveAttribute("aria-pressed", "true");

  await sit.click();
  await expect(sit).toHaveAttribute("aria-pressed", "false");
  await expect(button("Nghiêng")).toHaveAttribute("aria-pressed", "true");
});

test("phòng 3D: xe không có đèn, cửa, ghế thì không có nút", async ({
  page,
}) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
  await page.goto(url);
  await expectReady(page);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Tự quay")).toBeVisible();
  await expect(button("Đèn")).toHaveCount(0);
  await expect(button("Cửa")).toHaveCount(0);
  await expect(button("Ngồi trong xe")).toHaveCount(0);
});

test("phòng 3D: đổi phong cảnh giữ nguyên lựa chọn", async ({ page }) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  const canvas = room(page).locator("canvas");
  const scenery = page.getByLabel("Phong cảnh");
  const paint = page
    .getByRole("group", { name: /^Màu sơn/ })
    .getByRole("radio");
  await paint.nth(1).check();
  await canvas.evaluate((el) => el.setAttribute("data-same", ""));

  await expect(scenery).toHaveValue("dark");
  const before = await canvas.screenshot();
  await scenery.selectOption("light");
  await expect
    .poll(async () => (await canvas.screenshot()).equals(before))
    .toBe(false);
  // Same canvas and choices: nothing was loaded again.
  await expect(canvas).toHaveAttribute("data-same", "");
  await expect(paint.nth(1)).toBeChecked();
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
});

test("phòng 3D: phong cảnh ảnh thật chỉ tải khi chọn, hỏng thì giữ cảnh cũ", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on("request", (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith("/scenes/")) asked.push(pathname);
  });
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  expect(asked).toEqual([]);
  const canvas = room(page).locator("canvas");
  const scenery = page.getByLabel("Phong cảnh");

  await page.route("**/scenes/parking.webp", (r) => r.abort());
  await scenery.selectOption("light");
  await scenery.selectOption("parking");
  await expect(page.getByText("Chưa tải được phong cảnh.")).toBeVisible();
  await expect(scenery).toHaveValue("light");

  await page.unroute("**/scenes/parking.webp");
  const before = await canvas.screenshot();
  await scenery.selectOption("parking");
  await expect(page.getByText("Chưa tải được phong cảnh.")).toHaveCount(0);
  await expect(page.getByText("Đang tải phong cảnh…")).toHaveCount(0, {
    timeout: 20_000,
  });
  await expect(scenery).toHaveValue("parking");
  await expect
    .poll(async () => (await canvas.screenshot()).equals(before))
    .toBe(false);
  expect(asked.some((p) => p.includes("sunset"))).toBe(false);
});

test("phòng 3D: đường dẫn mở lại đúng cấu hình, giữ khi tải lại", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await page.getByRole("radio", { name: /Đen bóng/ }).check();
  await page.getByLabel("Phong cảnh").selectOption("light");
  await page.getByRole("button", { name: "Đèn", exact: true }).click();
  await page.getByRole("button", { name: "Bên", exact: true }).click();
  await page.getByRole("button", { name: "Chia sẻ cấu hình" }).click();
  await expect(page.getByText("Đã chép đường dẫn")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // One room at a time: two of them drawing without a GPU take CI's slower
  // machines past the limit below.
  await page.close();
  const other = await context.newPage();
  await other.goto(link);
  for (let visit = 0; visit < 2; visit++) {
    await expect(room(other)).toHaveAttribute("data-room-load", "ready", {
      timeout: 20_000,
    });
    // Shown at once, without the opening.
    await expect(other.getByRole("button", { name: "Bỏ qua" })).toHaveCount(0);
    await expect(other.getByRole("radio", { name: /Đen bóng/ })).toBeChecked();
    await expect(other.getByTestId("room-total")).toHaveText(
      /12\.150\.000\.000/,
    );
    await expect(other.getByLabel("Phong cảnh")).toHaveValue("light");
    for (const [name, pressed] of [
      ["Đèn", "true"],
      ["Cửa", "false"],
      ["Bên", "true"],
    ] as const)
      await expect(
        other.getByRole("button", { name, exact: true }),
      ).toHaveAttribute("aria-pressed", pressed);
    expect(other.url()).toBe(link);
    if (visit === 0) await other.reload();
  }

  await other.goto(`${url}?paint=khong-co&seat=driver`);
  await expect(
    other.getByRole("button", { name: "Ghế lái", exact: true }),
  ).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  await expect(other.getByRole("radio", { name: /Đỏ ruby/ })).toBeChecked();
});

test("phòng 3D: chụp ảnh xe", async ({ page }) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Chụp ảnh xe" }).click();
  const photo = await saved;
  expect(photo.suggestedFilename()).toBe(`${slug}.jpg`);
  const image = sharp(await readFile(await photo.path()));
  const { format, width = 0, height = 0 } = await image.metadata();
  expect(format).toBe("jpeg");
  expect(Math.max(width, height)).toBeGreaterThanOrEqual(2500);
  // Not a blank canvas.
  const { channels } = await image.stats();
  expect(Math.max(...channels.map((c) => c.stdev))).toBeGreaterThan(5);
  await expect(page.getByText("Đã lưu ảnh")).toBeVisible();
});

test("phòng 3D: màn mở đầu tự hết, bỏ qua được, tắt khi giảm chuyển động", async ({
  page,
}) => {
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  const skip = page.getByRole("button", { name: "Bỏ qua" });
  const lights = page.getByRole("button", { name: "Đèn", exact: true });
  await page.goto(url);
  await expect(skip).toBeVisible({ timeout: 20_000 });
  await expect(skip).toHaveCount(0, { timeout: 20_000 });
  await expect(lights).toHaveAttribute("aria-pressed", "false");

  await page.reload();
  await skip.click({ timeout: 20_000 });
  await expect(skip).toHaveCount(0);
  await expect(lights).toBeVisible();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(lights).toBeVisible({ timeout: 20_000 });
  await expect(skip).toHaveCount(0);
});

test("phòng 3D: mô hình hỏng rồi thử lại được", async ({ page }) => {
  await page.route("**/*.glb", (r) => r.fulfill({ status: 404 }));
  await page.goto(url);
  await expect(room(page)).toHaveAttribute("data-room-load", "error", {
    timeout: 20_000,
  });
  await page.unroute("**/*.glb");
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expectReady(page);
});

test("phòng 3D: gói 3D không tải được, thử lại thì tải", async ({
  page,
  request,
}) => {
  // Name and price are in the HTML; three.js is not in the first scripts.
  const html = await (await request.get(url)).text();
  expect(html).toContain("Solvane");
  const scripts = initialScriptUrls(html);
  expect(scripts.length).toBeGreaterThan(0);
  for (const src of scripts) {
    const js = await (await request.get(src)).text();
    expect(js, src).not.toContain(THREE_MARKER);
  }

  const chunks = await blockThreeChunks(page);
  await page.route("**/*.glb", (r) => r.fulfill({ path: GLB }));
  await page.goto(url);
  await expect(room(page)).toHaveAttribute("data-room-load", "error", {
    timeout: 15_000,
  });
  expect(chunks.blocked.length).toBeGreaterThan(0);
  await chunks.unblock();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expectReady(page);
});

test("phòng 3D: slug không có thật thì báo không tìm thấy", async ({
  page,
}) => {
  await page.goto("/cars/khong-co-xe-nay/3d");
  await expect(room(page)).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
    "content",
    /noindex/,
  );
});

test("phòng 3D: khách đăng nhập rồi lưu cấu hình, mở lại và xóa", async ({
  page,
  context,
}) => {
  await context.route("**/*.glb", (r) => r.fulfill({ path: GLB_WITH_PARTS }));
  await page.goto(url);
  await expectReady(page);
  await page.getByRole("radio", { name: /Đen bóng/ }).check();
  await page.getByLabel("Phong cảnh").selectOption("light");
  const save = page.getByRole("button", { name: "Lưu cấu hình" });
  await save.click();

  // Off to sign in, and back to the same room.
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(GUEST_A);
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expectReady(page);
  await expect(page.getByRole("radio", { name: /Đen bóng/ })).toBeChecked();

  // The same configuration twice is kept once.
  for (let press = 0; press < 2; press++) {
    await save.click();
    await expect(
      page.getByText("Đã lưu cấu hình vào tài khoản."),
    ).toBeVisible();
    await page.reload();
    await expectReady(page);
  }

  await page.goto("/account/configs");
  const row = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ has: page.locator(`a[href="/cars/${slug}"]`) });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("Đen bóng");
  await expect(row).toContainText("12.150.000.000");
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);

  // The showroom changed the price since.
  const setPrice = (price: number) =>
    adminClient().from("cars").update({ price }).eq("id", carId);
  await setPrice(11_000_000_000);
  try {
    await page.reload();
    await expect(row).toContainText("11.150.000.000");
    await expect(row).toContainText(/Giá lúc lưu: 12\.150\.000\.000/);
  } finally {
    await setPrice(12_000_000_000);
  }

  await row.getByRole("link", { name: /^Mở trong 3D/ }).click();
  await expectReady(page);
  await expect(page.getByRole("radio", { name: /Đen bóng/ })).toBeChecked();
  await expect(page.getByLabel("Phong cảnh")).toHaveValue("light");

  await page.goto("/account/configs");
  await row.getByRole("button", { name: /^Xóa cấu hình/ }).click();
  await expect(row).toHaveCount(0);
});
