import { expect, test, type Page } from "@playwright/test";
import { addCar, clearOrders, removeCars } from "./helpers/orders";
import {
  adminClient,
  GUEST_A,
  SEED_PASSWORD,
  signIn,
} from "./helpers/supabase";

// The gateway is scripts/fake-vnpay.mjs, which signs like VNPay.

const cars: string[] = [];
/** The page of this test's car. */
let CAR: string;

async function newCar() {
  const car = await addCar();
  cars.push(car.id);
  return `/cars/${car.slug}`;
}

test.beforeEach(async () => {
  await clearOrders();
  CAR = await newCar();
});
test.afterEach(async () => {
  await clearOrders();
  await removeCars(cars.splice(0));
});

async function agreeAndPay(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Thanh toán qua VNPay" }).click();
  await expect(
    page.getByRole("heading", { name: "Cổng thanh toán giả" }),
  ).toBeVisible();
}

async function openGateway(page: Page) {
  await page.goto(CAR);
  await page.getByRole("button", { name: "Đặt cọc" }).click();
  await agreeAndPay(page);
}

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

test("khách chưa đăng nhập: đăng nhập rồi đặt cọc và thanh toán", async ({
  page,
}) => {
  await page.goto(CAR);
  await page.getByRole("link", { name: "Đặt cọc", exact: true }).click();
  await page.getByLabel("Email").fill(GUEST_A);
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();

  // The dialog opens by itself, with the terms and the amount.
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Tiền cọc (5%)");
  await expect(dialog).toContainText("không trừ tiền thật");
  await agreeAndPay(page);
  await page.getByRole("button", { name: "Trả tiền", exact: true }).click();

  await expect(heading(page, "Đã nhận tiền cọc")).toBeVisible();
  await expect(page.getByText(/hủy trước/)).toBeVisible();
  // The public page knows at once.
  await page.goto(CAR);
  await expect(page.getByText("Xe đã có người đặt cọc.")).toBeVisible();
  await page.goto("/account/orders");
  await expect(page.getByRole("main").getByRole("listitem")).toContainText(
    "Đã đặt cọc",
  );
});

test("VNPay không báo về: hỏi lại VNPay và vẫn ghi nhận", async ({ page }) => {
  await signIn(page, GUEST_A);
  await openGateway(page);
  await page.getByRole("button", { name: "Trả tiền, không báo về" }).click();
  await expect(heading(page, "Đã nhận tiền cọc")).toBeVisible();
});

test("hủy ở cổng thanh toán, thử lại, rồi hủy đơn", async ({ page }) => {
  await signIn(page, GUEST_A);
  await openGateway(page);
  await page.getByRole("button", { name: "Hủy giao dịch" }).click();
  await expect(heading(page, "Xe đang được giữ cho bạn")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^1[45]:\d\d$/);

  // From the car's page the customer finds the way back to the order.
  await page.goto(CAR);
  await page.getByRole("link", { name: "Tiếp tục thanh toán" }).click();
  await page.getByRole("button", { name: "Thanh toán qua VNPay" }).click();
  await page.getByRole("button", { name: "Hủy giao dịch" }).click();

  await page.getByRole("button", { name: "Hủy đơn" }).click();
  await expect(heading(page, "Đơn đã hủy")).toBeVisible();
  await page.getByRole("link", { name: "Quay lại xe" }).click();
  await expect(page.getByRole("button", { name: "Đặt cọc" })).toBeVisible();
});

test("một đơn chờ mỗi khách; hết giờ thì đơn hết hạn", async ({ page }) => {
  await signIn(page, GUEST_A);
  await openGateway(page);

  await page.goto(await newCar());
  await page.getByRole("button", { name: "Đặt cọc" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Thanh toán qua VNPay" }).click();
  await expect(dialog.getByRole("alert")).toContainText("xe khác");
  await dialog.getByRole("link", { name: "Mở đơn đó" }).click();
  await expect(heading(page, "Xe đang được giữ cho bạn")).toBeVisible();

  await adminClient()
    .from("orders")
    .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
    .eq("status", "pending_payment")
    .throwOnError();
  await page.reload();
  await expect(heading(page, "Đơn đã hết hạn")).toBeVisible();
});

test("không xem được đơn của người khác; tin báo sai chữ ký bị từ chối", async ({
  page,
  request,
}) => {
  await signIn(page, GUEST_A);
  await openGateway(page);
  const { data: order } = await adminClient()
    .from("orders")
    .select("id")
    .eq("status", "pending_payment")
    .single()
    .throwOnError();
  await page.context().clearCookies();
  await signIn(page, "khach.b@showroom.test");
  await page.goto(`/account/orders/${order!.id}`);
  await expect(page.getByText("Không tìm thấy trang")).toBeVisible();

  const forged = await request.get(
    "/api/payments/webhook/vnpay?vnp_TxnRef=x&vnp_ResponseCode=00&vnp_TransactionStatus=00&vnp_SecureHash=abc",
  );
  expect(await forged.json()).toMatchObject({ RspCode: "97" });
});
