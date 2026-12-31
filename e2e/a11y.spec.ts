import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addCar, clearOrders, openGateway, removeCars } from "./helpers/orders";
import { openSettings } from "./helpers/settings";
import {
  ADMIN,
  adminClient,
  GUEST_A,
  signIn,
  SOLVANE_MODEL_ID,
  STAFF,
} from "./helpers/supabase";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoViolations(page: Page) {
  // Something half faded in has the wrong colours: let it finish. A dialog that
  // has only just opened has no animation yet, just its starting style.
  await expect(page.locator("[data-starting-style]")).toHaveCount(0);
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== "running" ||
          a.effect?.getComputedTiming().endTime === Infinity,
      ),
  );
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

test("đặt cọc: hộp thoại, trang đơn và quy định không có lỗi truy cập", async ({
  page,
}) => {
  await clearOrders();
  const car = await addCar();
  try {
    await signIn(page, GUEST_A);
    await page.goto(`/cars/${car.slug}`);
    await page.getByRole("button", { name: "Đặt cọc" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoViolations(page);
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Thanh toán qua VNPay" }).click();
    await page.getByRole("button", { name: "Hủy giao dịch" }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await expectNoViolations(page);
    await page.goto("/account/orders");
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
    await expectNoViolations(page);
    await page.goto("/deposit-terms");
    await expectNoViolations(page);
  } finally {
    await clearOrders();
    await removeCars([car.id]);
  }
});

test("đơn đã trả tiền, với khách và với quản trị, không có lỗi truy cập", async ({
  page,
}) => {
  await clearOrders();
  const car = await addCar();
  try {
    await signIn(page, GUEST_A);
    await openGateway(page, `/cars/${car.slug}`);
    await page.getByRole("button", { name: "Trả tiền", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Đã nhận tiền cọc" }),
    ).toBeVisible();
    await expectNoViolations(page);
    const id = new URL(page.url()).pathname.split("/").pop();
    await page.getByRole("button", { name: "Hủy đơn" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectNoViolations(page);

    await page.context().clearCookies();
    await signIn(page, ADMIN);
    await page.goto("/admin/orders");
    await expect(
      page.getByRole("button", { name: "Lưu quy định" }),
    ).toBeVisible();
    await expectNoViolations(page);
    await page.goto(`/admin/orders/${id}`);
    await page.getByRole("button", { name: "Hủy đơn" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectNoViolations(page);
  } finally {
    await clearOrders();
    await removeCars([car.id]);
  }
});

test("lịch lái thử, với khách và với quản trị, không có lỗi truy cập", async ({
  page,
}) => {
  await clearOrders();
  const car = await addCar();
  try {
    await signIn(page, GUEST_A);
    await page.goto(`/cars/${car.slug}`);
    await page.getByRole("button", { name: "Đặt lịch lái thử" }).click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("group", { name: "Chọn ngày" })
      .getByRole("radio")
      .nth(1)
      .check();
    await dialog.getByRole("radio", { name: "10:00" }).check();
    await expectNoViolations(page);
    await dialog.getByLabel("Số điện thoại").fill("0947636963");
    await dialog.getByRole("button", { name: "Gửi yêu cầu" }).click();
    await expect(page.getByRole("status")).toContainText("Đã gửi yêu cầu");
    await expectNoViolations(page);

    await page.context().clearCookies();
    await signIn(page, STAFF);
    await page.goto("/admin/bookings");
    await expect(page.getByRole("button", { name: "Đổi giờ" })).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole("button", { name: "Đổi giờ" }).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectNoViolations(page);
  } finally {
    await removeCars([car.id]);
    await clearOrders();
  }
});

test("/admin/cars không có lỗi truy cập", async ({ page }) => {
  await signIn(page, STAFF);
  await page.goto("/admin/cars");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoViolations(page);
});

test("/admin và /admin/hall không có lỗi truy cập", async ({ page }) => {
  await signIn(page, STAFF);
  for (const [path, name] of [
    ["/admin", "Tổng quan"],
    ["/admin/hall", "Sảnh trưng bày"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expectNoViolations(page);
  }
});

test("các trang sửa của quản trị không có lỗi truy cập", async ({ page }) => {
  const { data: car } = await adminClient()
    .from("cars")
    .select("id")
    .eq("slug", "solvane-aria-gt-2025")
    .single();
  await signIn(page, ADMIN);
  await page.goto(`/admin/cars/${car!.id}`);
  for (const name of ["Thông tin", "Thông số", "Ảnh", "Mô hình 3D", "Chỗ"]) {
    await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click();
    await expectNoViolations(page);
  }
  for (const [path, heading] of [
    ["/admin/models?edit=new", "Thêm mẫu xe"],
    [`/admin/models/${SOLVANE_MODEL_ID}?edit=new`, "Thêm tuỳ chọn"],
    ["/admin/brands?edit=new", "Thêm hãng"],
  ] as const) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { level: 2, name: heading }),
    ).toBeVisible();
    await expectNoViolations(page);
  }
  await page.goto("/admin/users");
  await page
    .getByRole("button", { name: /^Đổi quyền/ })
    .first()
    .click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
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

test("đầu trang không bị cắt, menu điện thoại đủ mục", async ({ page }) => {
  const header = page.locator("header").first();
  const over = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  const openMenu = async () => {
    await header.getByRole("button", { name: "Mở menu" }).click();
    return page.getByRole("dialog", { name: "Menu" });
  };

  await page.goto("/cars");
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const button = header.getByRole("button", { name: "Mở menu" });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(await over(), `${width} px`).toBeLessThanOrEqual(0);
  }

  await page.setViewportSize({ width: 390, height: 800 });
  let menu = await openMenu();
  await expect(menu.getByRole("link", { name: "Xe đang bán" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(menu.getByRole("group", { name: "Ngôn ngữ" })).toBeVisible();
  await expect(menu.getByRole("radio", { name: "USD" })).toBeEnabled();
  await expect(menu.getByRole("link", { name: "Đăng nhập" })).toBeVisible();
  await expectNoViolations(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(header.getByRole("button", { name: "Mở menu" })).toBeFocused();

  // "Contact" closes the menu and shows the footer.
  menu = await openMenu();
  await menu.getByRole("link", { name: "Liên hệ" }).click();
  await expect(menu).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Ghé showroom" }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: "Chỉ đường" })).toHaveAttribute(
    "href",
    /google\.com\/maps\/dir/,
  );

  // Staff have the most in the panel: all of it must fit at 1024 px.
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, STAFF);
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/cars");
  const settings = await openSettings(page);
  await expect(settings.getByRole("link", { name: "Quản trị" })).toBeVisible();
  await expect(
    settings.getByRole("button", { name: "Đăng xuất" }),
  ).toBeInViewport({ ratio: 1 });
  await expectNoViolations(page);
  expect(await over(), "1024 px").toBeLessThanOrEqual(0);
});
