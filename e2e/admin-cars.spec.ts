import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  blockThreeChunks,
  initialScriptUrls,
  THREE_MARKER,
} from "./helpers/chunks";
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
  await page.goto("/");
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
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
  await expect(page.getByRole("heading", { name: SLUG })).toBeVisible();
  const adminUrl = page.url();

  // Cover image: re-encoded to WebP in the browser, then uploaded straight to Storage.
  const cover = page.locator("form").filter({
    has: page.getByLabel("Ảnh bìa", { exact: true }),
  });
  await cover
    .getByLabel("Ảnh bìa", { exact: true })
    .setInputFiles(path.join(FIXTURES, "media", "tiny.jpg"));
  await cover.getByRole("button", { name: "Tải lên" }).click();
  await expect(cover.getByText("Đã tải lên.")).toBeVisible();
  await expect(page.getByText("Xe đã có ảnh bìa.")).toBeVisible();

  // The credit can be corrected without uploading the image again.
  const item = page.getByRole("listitem").filter({ hasText: "1. Ảnh" });
  await item.getByText("Sửa thông tin").click();
  await item.getByLabel("Tác giả ảnh hoặc video").fill("Tác giả đã sửa");
  await item.getByRole("button", { name: "Lưu thông tin" }).click();
  await expect(item.getByText("Đã lưu thông tin.")).toBeVisible();
  await expect(item.getByText("Tác giả: Tác giả đã sửa")).toBeVisible();

  // The model needs its licence on record first.
  const license = page.getByRole("region", { name: "Giấy phép mô hình" });
  await license
    .getByLabel("Giấy phép", { exact: true })
    .selectOption("CC-BY-4.0");
  await license.getByLabel("Tác giả").fill("Tác giả E2E");
  await license
    .getByLabel("Trang nguồn của mô hình")
    .fill("https://example.com/models/e2e");
  await license.getByLabel("Ngày tải về").fill("2026-12-01");
  await license.getByRole("button", { name: "Lưu" }).click();
  await expect(license.getByText("Đã lưu.")).toBeVisible();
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

  // Staff preview the uploaded model in the same viewer guests get.
  await expectViewerOpensAndCloses(page, "Xem trước");

  await page.getByRole("button", { name: "Hiện xe" }).click();
  await expect(page.getByRole("button", { name: "Ẩn xe" })).toBeVisible();

  // Kịch bản 9: give the car a slot far from the others; the hall shows it
  // there after a reload but does not fetch its GLB (too far from the camera).
  const slot = page.locator("form").filter({
    has: page.getByLabel("Vị trí X (m)"),
  });
  await slot.getByLabel("Vị trí X (m)").fill("20");
  await slot.getByLabel("Vị trí Y (m)").fill("0");
  await slot.getByLabel("Vị trí Z (m)").fill("0");
  await slot.getByRole("button", { name: "Lưu" }).click();
  await expect(slot.getByText("Đã lưu.")).toBeVisible();

  await page.goto("/");
  await expect(page.locator('[data-lobby-ready="true"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  const marker = page.getByTestId(`lobby-car-${SLUG}`);
  await expect(marker).toHaveAttribute("data-slot-x", "20");
  await expect(marker).toHaveAttribute("data-load", "idle");

  // A guest picks the new car from the keyboard list: it loads on demand.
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
  await page.getByRole("link", { name: new RegExp(MODEL_NAME) }).click();
  await expect(page).toHaveURL(new RegExp(`/cars/${SLUG}$`));
  await expect(page.getByText(/Mô hình 3D/)).toBeVisible();
  await expect(page.getByText(/CC-BY-4\.0/)).toBeVisible();
  await expectViewerOpensAndCloses(page, "Xem 3D");

  // A GLB that fails shows the error in the viewer, which still closes.
  await page.route("**/*.glb", (r) => r.fulfill({ status: 404 }));
  await page.getByRole("button", { name: "Xem 3D", exact: true }).click();
  const viewer = page.getByRole("dialog", { name: new RegExp(MODEL_NAME) });
  await expect(viewer).toHaveAttribute("data-stage-load", "error", {
    timeout: 20_000,
  });
  await expect(viewer.getByText("Không tải được mô hình")).toBeVisible();
  await viewer.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(viewer).toBeHidden();
  await page.unroute("**/*.glb");

  // Guests (the `request` context has no session) get the cached public page.
  const shown = await (await request.get(`/cars/${SLUG}`)).text();
  expect(shown).toContain(MODEL_NAME);
  // The viewer stays out of the page's first load: no three.js in the scripts
  // it loads or preloads.
  expect(shown).toContain("Xem 3D");
  expect(shown).not.toContain("@react-three");
  const scripts = initialScriptUrls(shown);
  expect(scripts.length).toBeGreaterThan(0);
  for (const src of scripts) {
    const js = await (await request.get(src)).text();
    expect(js, src).not.toContain(THREE_MARKER);
  }

  // Hiding the car must reach guests at once, not when the cache entry expires.
  await page.goto(adminUrl);
  await page.getByRole("button", { name: "Ẩn xe" }).click();
  await expect(page.getByRole("button", { name: "Hiện xe" })).toBeVisible();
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

test("gói 3D không tải được: hộp thoại báo lỗi, đóng được, mở lại thì tải", async ({
  page,
}) => {
  // A published car of its own, so its page is not one the build prerendered.
  const admin = adminClient();
  const slug = `e2e-chunk-${token}`;
  const { data: car, error } = await admin
    .from("cars")
    .insert({
      model_id: modelId,
      slug,
      year: 2025,
      price: 12_000_000_000,
      condition: "new",
      fuel_type: "petrol",
      is_published: true,
      glb_url: "cars/e2e/model/chunk.glb",
      model_license: "CC0-1.0",
      model_author: "E2E",
      model_source_url: "https://example.com/models/e2e",
      model_downloaded_at: "2026-12-01",
    })
    .select("id")
    .single();
  expect(error).toBeNull();

  try {
    const chunks = await blockThreeChunks(page);
    await page.route("**/*.glb", (r) =>
      r.fulfill({ path: path.join(FIXTURES, "glb", "ok.glb") }),
    );
    await page.goto(`/cars/${slug}`);
    const opener = page.getByRole("button", { name: "Xem 3D", exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: new RegExp(MODEL_NAME) });
    await expect(dialog).toHaveAttribute("data-stage-load", "error", {
      timeout: 15_000,
    });
    expect(chunks.blocked.length).toBeGreaterThan(0);
    await expect(dialog.getByText("Không tải được mô hình")).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // The chunk can be reached again: opening the viewer asks for it anew.
    await chunks.unblock();
    await expectViewerOpensAndCloses(page, "Xem 3D");
  } finally {
    await admin.from("cars").delete().eq("id", car!.id);
  }
});
