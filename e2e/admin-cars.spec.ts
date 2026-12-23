import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { initialScriptUrls, THREE_MARKER } from "./helpers/chunks";
import { openHall } from "./helpers/hall";
import { adminClient, randomToken, signIn, STAFF } from "./helpers/supabase";

const FIXTURES = path.join(__dirname, "..", "tests", "fixtures");
const MEROVIC_ID = "b0000000-0000-4000-8000-000000000005";

// Unique per run, so a search for the model name finds only this car.
const token = randomToken();
const MODEL_NAME = `Zeta${token}`;
const SLUG = `e2e-zeta-${token}`;
let modelId: string;

test.beforeAll(async () => {
  const { data, error } = await adminClient()
    .from("car_models")
    .insert({
      brand_id: MEROVIC_ID,
      name: MODEL_NAME,
      slug: `e2e-model-${token}`,
      body_type: "coupe",
    })
    .select("id")
    .single();
  expect(error).toBeNull();
  modelId = data!.id;
});

test.afterAll(async () => {
  const admin = adminClient();
  const { data: car } = await admin
    .from("cars")
    .select("id")
    .eq("slug", SLUG)
    .maybeSingle();
  if (car) {
    for (const bucket of ["car-media", "car-models"]) {
      for (const folder of ["cover", "image", "model", "panorama", "video"]) {
        const prefix = `cars/${car.id}/${folder}`;
        const { data: files } = await admin.storage.from(bucket).list(prefix);
        if (files?.length)
          await admin.storage
            .from(bucket)
            .remove(files.map((f) => `${prefix}/${f.name}`));
      }
    }
    await admin.from("cars").delete().eq("id", car.id);
  }
  await admin.from("car_models").delete().eq("id", modelId);
});

/**
 * Opens the single-car viewer from the button named `label`, waits for the
 * model, closes it with Esc and checks focus went back to the button.
 */
async function expectViewerOpensAndCloses(page: Page, label: string) {
  const opener = page.getByRole("button", { name: label, exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: new RegExp(MODEL_NAME) });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-stage-load", "ready", {
    timeout: 20_000,
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // The close button does the same.
  await opener.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
}

/** Opens the hall, Tabs from it to the list button of `slug` and presses Enter. */
async function openHallAndPick(page: Page, slug: string) {
  await openHall(page);
  const button = page.getByTestId(`lobby-car-${slug}`);
  await page.getByRole("group", { name: "Sảnh trưng bày 3D" }).focus();
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press("Tab");
    if (await button.evaluate((el) => el === document.activeElement)) break;
  }
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/cars/${slug}$`));
}

test("nhân viên thêm xe kèm GLB, xe hiện trên /cars", async ({
  page,
  request,
  browser,
}) => {
  // The whole journey from upload to the 3D pages: about 30 s on CI, where
  // WebGL runs in software.
  test.slow();
  await signIn(page, STAFF);

  await page.goto("/admin/cars/new");
  await page
    .getByLabel("Mẫu xe")
    .selectOption({ label: `Merovic ${MODEL_NAME}` });
  await page.getByLabel("Slug (đường dẫn)").fill(SLUG);
  await page.getByLabel("Năm sản xuất").fill("2025");
  await page.getByLabel("Giá (VND)").fill("12000000000");
  await page.getByLabel("Mô tả (tiếng Việt)").fill("Xe thử nghiệm E2E.");
  await page.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/cars\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", { level: 1, name: `Merovic ${MODEL_NAME} 2025` }),
  ).toBeVisible();
  const adminUrl = page.url();
  const tab = (name: string) =>
    page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
  /** The one Save button, for whatever changed in any tab. */
  const save = async () => {
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(
      page.getByText("Không có thay đổi nào chưa lưu."),
    ).toBeVisible();
  };

  await tab("Ảnh");
  // Cover image: re-encoded to WebP in the browser, then uploaded straight to Storage.
  const cover = page.locator("form").filter({
    has: page.getByLabel("Ảnh bìa", { exact: true }),
  });
  await cover
    .getByLabel("Ảnh bìa", { exact: true })
    .setInputFiles(path.join(FIXTURES, "media", "tiny.jpg"));
  await cover.getByRole("button", { name: "Tải lên" }).click();
  await expect(cover.getByText("Đã tải lên.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Đã có ảnh bìa" }),
  ).toBeVisible();

  // The credit can be corrected without uploading the image again.
  const item = page.getByRole("listitem").filter({ hasText: "1. Ảnh" });
  await item.getByText("Sửa thông tin").click();
  await item.getByLabel("Tác giả ảnh hoặc video").fill("Tác giả đã sửa");
  await item.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(item.getByText("Đã lưu thông tin.")).toBeVisible();
  await expect(item.getByText("Tác giả: Tác giả đã sửa")).toBeVisible();

  // The model needs its licence on record first.
  await tab("Mô hình 3D");
  const license = page.getByRole("form", { name: "Giấy phép mô hình" });
  await license
    .getByLabel("Giấy phép", { exact: true })
    .selectOption("CC-BY-4.0");
  await license.getByLabel("Tác giả").fill("Tác giả E2E");
  await license
    .getByLabel("Trang nguồn của mô hình")
    .fill("https://example.com/models/e2e");
  await license.getByLabel("Ngày tải về").fill("2026-12-01");
  await save();
  await expect(page.getByText(/^Cần nhập đủ giấy phép/)).toHaveCount(0);

  const model = page.locator("form").filter({
    has: page.getByLabel("Mô hình 3D (.glb)"),
  });
  await model
    .getByLabel("Mô hình 3D (.glb)")
    .setInputFiles(path.join(FIXTURES, "glb", "ok.glb"));
  await model.getByRole("button", { name: "Tải lên" }).click();
  await expect(model.getByText("Đã tải lên.")).toBeVisible();
  await expect(page.getByText("Xe đã có mô hình 3D.")).toBeVisible();

  // Staff preview the uploaded model in the single-car viewer.
  await expectViewerOpensAndCloses(page, "Xem trước");

  // A GLB that fails shows the error in the viewer, which still closes.
  await page.route("**/*.glb", (r) => r.fulfill({ status: 404 }));
  await page.getByRole("button", { name: "Xem trước", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: new RegExp(MODEL_NAME) });
  await expect(viewer).toHaveAttribute("data-stage-load", "error", {
    timeout: 20_000,
  });
  await expect(viewer.getByText("Không tải được mô hình")).toBeVisible();
  await viewer.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(viewer).toBeHidden();
  await page.unroute("**/*.glb");

  // Three more photos, so that the public page is as long as a real car's.
  const db = adminClient();
  const { data: photo, error: photoError } = await db
    .from("car_media")
    .select("car_id, url, cars!inner(slug)")
    .eq("cars.slug", SLUG)
    .eq("type", "image")
    .limit(1)
    .single();
  expect(photoError).toBeNull();
  const { error: morePhotosError } = await db.from("car_media").insert(
    [1, 2, 3].map((i) => ({
      car_id: photo!.car_id,
      type: "image",
      url: photo!.url,
      sort_order: 10 + i,
    })),
  );
  expect(morePhotosError).toBeNull();

  const shownSwitch = page.getByRole("switch", { name: /^Hiện Merovic/ });
  await shownSwitch.check();
  await expect(page.getByText(/^Đã hiện Merovic/)).toBeVisible();

  // Kịch bản 9: give the car a free place; the hall shows it there after a
  // reload.
  const slot = page.locator("form").filter({
    has: page.getByRole("group", { name: "Chọn chỗ cho xe" }),
  });
  await tab("Chỗ trong sảnh");
  // Without a place of its own it has none to trade.
  await expect(
    slot.getByRole("radio", { name: /, đang có / }).first(),
  ).toBeDisabled();
  const free = slot.getByRole("radio", { name: /^Chỗ \S+, trống$/ }).last();
  const spot = await free.inputValue();
  await free.check();
  await save();

  await openHall(page);
  const marker = page.getByTestId(`lobby-car-${SLUG}`);
  await expect(marker).toHaveAttribute("data-spot", spot);

  // Now the two cars can trade places, there and back.
  for (const back of [false, true]) {
    await page.goto(adminUrl);
    await tab("Chỗ trong sảnh");
    const target = back
      ? slot.locator(`input[value="${spot}"]`)
      : slot.getByRole("radio", { name: /, đang có / }).first();
    const to = await target.inputValue();
    await target.check();
    await expect(slot.getByText(/^Khi lưu, .* sẽ chuyển sang/)).toBeVisible();
    await save();
    await page.reload();
    await tab("Chỗ trong sảnh");
    await expect(slot.locator(`input[value="${to}"]`)).toBeChecked();
  }

  // A guest picks the new car from the keyboard list.
  const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage();
    await openHallAndPick(guestPage, SLUG);
    await expect(guestPage.getByTestId(`lobby-car-${SLUG}`)).toHaveAttribute(
      "data-load",
      "ready",
      { timeout: 20_000 },
    );
    await expect(guestPage.getByRole("dialog")).toBeVisible();
  } finally {
    await guest.close();
  }

  // A GLB that fails (404) leaves the car on its billboard: the panel still
  // opens, the error shows, and the hall stays ready.
  const broken = await browser.newContext();
  try {
    const brokenPage = await broken.newPage();
    await brokenPage.route("**/*.glb", (r) => r.fulfill({ status: 404 }));
    await openHallAndPick(brokenPage, SLUG);
    await expect(brokenPage.getByTestId(`lobby-car-${SLUG}`)).toHaveAttribute(
      "data-load",
      "error",
      { timeout: 20_000 },
    );
    const dialog = brokenPage.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Không tải được mô hình")).toBeVisible();
    await expect(brokenPage.locator('[data-lobby-ready="true"]')).toHaveCount(
      1,
    );
  } finally {
    await broken.close();
  }

  await page.goto(`/cars?q=${MODEL_NAME}`);
  await expect(page.getByRole("article")).toHaveCount(1);
  await page
    .getByRole("article")
    .getByRole("link", { name: new RegExp(MODEL_NAME) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/cars/${SLUG}$`));
  await expect(page.getByText(/Mô hình 3D/)).toBeVisible();
  await expect(page.getByText(/CC-BY-4\.0/)).toBeVisible();
  await page.getByRole("link", { name: "Trải nghiệm 3D" }).click();
  await expect(page).toHaveURL(new RegExp(`/cars/${SLUG}/3d$`));
  await expect(page.getByTestId("car-room")).toHaveAttribute(
    "data-room-load",
    "ready",
    { timeout: 20_000 },
  );

  // Guests (the `request` context has no session) get the cached public page.
  const shown = await (await request.get(`/cars/${SLUG}`)).text();
  expect(shown).toContain(MODEL_NAME);
  // With photos and a 3D model too, the hero is in the HTML shown at once, not
  // in a hidden "S:" segment (see catalog.spec.ts).
  expect(shown.match(/aria-label="Phóng to ảnh/g)).toHaveLength(4);
  const hero = shown.search(/<img[^>]*fetchpriority="high"/i);
  expect(hero).toBeGreaterThan(-1);
  expect(hero).toBeLessThan(shown.indexOf('id="S:'));
  // The 3D room stays out of the page's first load: no three.js in the scripts
  // it loads or preloads.
  expect(shown).toContain("Trải nghiệm 3D");
  expect(shown).not.toContain("@react-three");
  const scripts = initialScriptUrls(shown);
  expect(scripts.length).toBeGreaterThan(0);
  for (const src of scripts) {
    const js = await (await request.get(src)).text();
    expect(js, src).not.toContain(THREE_MARKER);
  }

  // Hiding the car must reach guests at once, not when the cache entry expires.
  await page.goto(adminUrl);
  await shownSwitch.uncheck();
  await expect(page.getByText(/^Đã ẩn Merovic/)).toBeVisible();
  const hidden = await (await request.get(`/cars/${SLUG}`)).text();
  expect(hidden).not.toContain(MODEL_NAME);
  expect(hidden).toMatch(/<meta name="robots" content="noindex/);
});

test("trang quản lý xe: ?page quá lớn hiện trang trống kèm liên kết về trang 1", async ({
  page,
}) => {
  await signIn(page, STAFF);
  await page.goto("/admin/cars?page=999");
  await expect(page.getByText("Trang này nằm ngoài danh sách.")).toBeVisible();
  await page.getByRole("link", { name: "Về trang 1" }).click();
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByRole("table")).toBeVisible();
});
