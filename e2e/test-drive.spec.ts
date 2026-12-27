import { expect, test, type Page } from "@playwright/test";
import { addCar, clearOrders, removeCars } from "./helpers/orders";
import {
  adminClient,
  GUEST_A,
  SEED_PASSWORD,
  signIn,
  STAFF,
} from "./helpers/supabase";

let car: { id: string; slug: string };
test.beforeEach(async () => {
  await clearOrders();
  car = await addCar();
});
test.afterEach(async () => {
  await removeCars([car.id]);
  await clearOrders();
});

const dialog = (page: Page) => page.getByRole("dialog");
const status = (page: Page, text: string) =>
  page.getByRole("main").getByText(text, { exact: true });

/** The second day on offer, so that the time of the test does not matter. */
async function choose(page: Page, hour: string, day = 1) {
  const box = page.getByRole("dialog").or(page.getByRole("alertdialog"));
  await box
    .getByRole("group", { name: "Chọn ngày" })
    .getByRole("radio")
    .nth(day)
    .check();
  await box.getByRole("radio", { name: hour }).check();
}

async function book(page: Page, hour: string) {
  await page.goto(`/cars/${car.slug}`);
  await page.getByRole("button", { name: "Đặt lịch lái thử" }).click();
  await choose(page, hour);
  await dialog(page).getByLabel("Số điện thoại").fill("0947 636 963");
  await dialog(page).getByLabel("Ghi chú").fill("Muốn chạy thử đường đèo");
  await dialog(page).getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page).toHaveURL(/\/account\/bookings\?booked=1$/);
}

async function asStaff(page: Page, path = "/admin/bookings") {
  await page.context().clearCookies();
  await signIn(page, STAFF);
  await page.goto(path);
}
const row = (page: Page) =>
  page
    .getByRole("listitem")
    .filter({ has: page.locator(`a[href$="${car.id}"]`) });

test("chưa đăng nhập: đăng nhập rồi đặt lịch, sau đó tự hủy", async ({
  page,
}) => {
  await page.goto(`/cars/${car.slug}`);
  await page.getByRole("link", { name: "Đặt lịch lái thử" }).click();
  await page.getByLabel("Email").fill(GUEST_A);
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(dialog(page)).toBeVisible();

  await choose(page, "10:00");
  await dialog(page).getByLabel("Số điện thoại").fill("12");
  await dialog(page).getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("9 đến 15");
  await dialog(page).getByLabel("Số điện thoại").fill("0947636963");
  await dialog(page).getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByRole("status")).toContainText("Đã gửi yêu cầu");
  await expect(status(page, "Chờ xác nhận")).toBeVisible();
  await expect(page.getByText(/10:00 đến 11:00/)).toBeVisible();

  await page.goto(`/cars/${car.slug}`);
  await page.getByRole("link", { name: "Xem lịch lái thử của bạn" }).click();
  await page.getByRole("button", { name: "Hủy lịch" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Hủy lịch" })
    .click();
  await expect(status(page, "Bạn đã hủy")).toBeVisible();
});

test("giờ vừa có người đặt: báo lại và khóa giờ đó", async ({ page }) => {
  await signIn(page, GUEST_A);
  await page.goto(`/cars/${car.slug}`);
  await page.getByRole("button", { name: "Đặt lịch lái thử" }).click();
  await choose(page, "09:00");
  const start = await dialog(page)
    .getByRole("radio", { name: "09:00" })
    .inputValue();
  const db = adminClient();
  const { data: other } = await db
    .from("profiles")
    .select("id")
    .eq("email", "khach.b@showroom.test")
    .single()
    .throwOnError();
  await db
    .from("test_drive_bookings")
    .insert({
      user_id: other!.id,
      car_id: car.id,
      scheduled_at: start,
      ends_at: new Date(Date.parse(start) + 3_600_000).toISOString(),
    })
    .throwOnError();
  await dialog(page).getByLabel("Số điện thoại").fill("0947636963");
  await dialog(page).getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText(
    "vừa có người đặt",
  );
  await expect(
    dialog(page).getByRole("radio", { name: "09:00" }),
  ).toBeDisabled();
});

test("nhân viên xác nhận, đổi giờ rồi từ chối kèm lý do", async ({ page }) => {
  await signIn(page, GUEST_A);
  await book(page, "11:00");

  await asStaff(page, "/admin");
  await page.getByRole("link", { name: /lịch lái thử chờ xác nhận/ }).click();
  await expect(row(page)).toContainText("0947636963");
  await expect(row(page)).toContainText("Muốn chạy thử đường đèo");
  await row(page).getByRole("button", { name: "Xác nhận" }).click();
  await expect(page.getByRole("status")).toContainText("Đã xác nhận lịch");

  await page.goto("/admin/bookings");
  await expect(row(page)).toContainText("Đã xác nhận");
  await row(page).getByRole("button", { name: "Đổi giờ" }).click();
  await choose(page, "14:00", 2);
  await page.getByRole("button", { name: "Lưu giờ mới" }).click();
  await expect(page.getByRole("status")).toContainText("Đã đổi giờ");
  await expect(row(page)).toContainText("14:00");

  await row(page).getByRole("button", { name: "Từ chối" }).click();
  const ask = page.getByRole("alertdialog");
  await expect(ask.getByRole("button", { name: "Từ chối" })).toBeDisabled();
  await ask.getByLabel(/^Lý do/).fill("Xe đang bảo dưỡng");
  await ask.getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("status")).toContainText("Đã từ chối");

  await page.context().clearCookies();
  await signIn(page, GUEST_A);
  await page.goto("/account/bookings");
  await expect(status(page, "Showroom từ chối")).toBeVisible();
  await expect(page.getByText("Lý do: Xe đang bảo dưỡng")).toBeVisible();
});

test("ghi nhận khách đã lái thử; xe đã bán không nhận lịch", async ({
  page,
}) => {
  await signIn(page, GUEST_A);
  await book(page, "15:00");
  const now = Date.now();
  await adminClient()
    .from("test_drive_bookings")
    .update({
      status: "confirmed",
      scheduled_at: new Date(now - 2 * 3_600_000).toISOString(),
      ends_at: new Date(now - 3_600_000).toISOString(),
    })
    .eq("car_id", car.id)
    .throwOnError();
  await asStaff(page, "/admin/bookings?show=past");
  await row(page).getByRole("button", { name: "Đã lái thử" }).click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận");
  await expect(row(page).getByRole("button")).toHaveCount(0);

  const sold = await addCar();
  try {
    await adminClient()
      .from("cars")
      .update({ status: "sold" })
      .eq("id", sold.id)
      .throwOnError();
    await page.goto(`/cars/${sold.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Đặt lịch lái thử")).toHaveCount(0);
  } finally {
    await removeCars([sold.id]);
  }
});

test("khách không vào được trang lịch của nhân viên", async ({ page }) => {
  await signIn(page, GUEST_A);
  await page.goto("/admin/bookings");
  await expect(page.getByText("Không tìm thấy trang")).toBeVisible();
});
