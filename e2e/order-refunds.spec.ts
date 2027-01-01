import { expect, test, type Page } from "@playwright/test";
import { addCar, clearOrders, openGateway, removeCars } from "./helpers/orders";
import { ADMIN, adminClient, GUEST_A, signIn, STAFF } from "./helpers/supabase";

// The gateway is scripts/fake-vnpay.mjs, which signs and refunds like VNPay.

let car: { id: string; slug: string };
test.beforeEach(async () => {
  await clearOrders();
  car = await addCar();
});
test.afterEach(async () => {
  await clearOrders();
  await removeCars([car.id]);
});

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name });

/** The customer pays for the test's car. `how` is a button of the gateway. */
async function payDeposit(page: Page, how = "Trả tiền") {
  await signIn(page, GUEST_A);
  await openGateway(page, `/cars/${car.slug}`);
  await page.getByRole("button", { name: how, exact: true }).click();
  await expect(heading(page, "Đã nhận tiền cọc")).toBeVisible();
  return new URL(page.url()).pathname.split("/").pop()!;
}

async function cancelAsCustomer(page: Page, confirm: string) {
  await page.getByRole("button", { name: "Hủy đơn" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: confirm })
    .click();
}

async function openAsStaff(page: Page, orderId: string) {
  await page.context().clearCookies();
  await signIn(page, STAFF);
  await page.goto(`/admin/orders/${orderId}`);
  await expect(heading(page, "Đơn ")).toBeVisible();
}

const carStatus = async () =>
  (
    await adminClient()
      .from("cars")
      .select("status")
      .eq("id", car.id)
      .single()
      .throwOnError()
  ).data!.status;

test("khách hủy trong 24 giờ: hoàn đủ tiền, xe mở lại", async ({ page }) => {
  await payDeposit(page);
  await cancelAsCustomer(page, "Hủy và nhận lại tiền cọc");
  await expect(heading(page, "Đã hoàn tiền cọc")).toBeVisible();
  await expect(page.getByText("Đã hoàn", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Quay lại xe" }).click();
  await expect(page.getByRole("button", { name: "Đặt cọc" })).toBeVisible();
});

test("hết 24 giờ trong lúc hỏi thì hỏi lại; hủy muộn mất cọc", async ({
  page,
}) => {
  const id = await payDeposit(page);
  await page.getByRole("button", { name: "Hủy đơn" }).click();
  await adminClient()
    .from("orders")
    .update({ paid_at: new Date(Date.now() - 24 * 3_600_000).toISOString() })
    .eq("id", id)
    .throwOnError();
  // A notification refreshes the page under the open question, which must not
  // turn into the other one.
  const paid = page.getByRole("definition", { includeHidden: true });
  const before = await paid.allTextContents();
  const { data: order } = await adminClient()
    .from("orders")
    .select("user_id")
    .eq("id", id)
    .single()
    .throwOnError();
  await expect(async () => {
    await adminClient()
      .from("notifications")
      .insert({
        user_id: order!.user_id,
        type: "deposit_paid",
        payload: { order_id: id },
      })
      .throwOnError();
    await expect
      .poll(() => paid.allTextContents(), { timeout: 2000 })
      .not.toEqual(before);
  }).toPass();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Hủy và nhận lại" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Vừa hết hạn 24 giờ");
  await expect(dialog).toContainText("Bạn mất");
  await dialog.getByRole("button", { name: "Hủy và mất tiền cọc" }).click();
  await expect(heading(page, "Đơn đã hủy")).toBeVisible();
  await expect(page.getByText("tiền cọc không được hoàn")).toBeVisible();
  expect(await carStatus()).toBe("available");
});

test("VNPay từ chối hoàn: nhân viên thấy lý do và hoàn lại", async ({
  page,
}) => {
  const id = await payDeposit(page, "Trả tiền, từ chối hoàn lần đầu");
  await cancelAsCustomer(page, "Hủy và nhận lại tiền cọc");
  await expect(heading(page, "Đơn đã hủy")).toBeVisible();
  await expect(page.getByText("nhân viên sẽ gửi lại")).toBeVisible();

  await page.context().clearCookies();
  await signIn(page, STAFF);
  await page.goto("/admin");
  await page.getByRole("link", { name: /khoản cọc cần hoàn/ }).click();
  await page.locator(`a[href$="${id}"]`).click();
  await expect(page.getByText("mã lỗi 99")).toBeVisible();
  await page.getByRole("button", { name: "Hoàn tiền lại" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Hoàn tiền lại" })
    .click();
  await expect(page.getByRole("status")).toContainText("đã nhận lệnh hoàn");
  await expect(page.getByText("Đã hoàn cọc", { exact: true })).toBeVisible();
});

test("VNPay không hoàn được: nhân viên ghi nhận đã hoàn thủ công", async ({
  page,
}) => {
  const id = await payDeposit(page, "Trả tiền, từ chối hoàn lần đầu");
  await cancelAsCustomer(page, "Hủy và nhận lại tiền cọc");
  await expect(heading(page, "Đơn đã hủy")).toBeVisible();

  await openAsStaff(page, id);
  await page.getByRole("button", { name: "Đã hoàn thủ công" }).click();
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", { name: "Đã hoàn thủ công" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/Mã giao dịch/).fill("FT26362001");
  await confirm.click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận khoản");
  await expect(page.getByText(/Hoàn thủ công lúc .*FT26362001/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Hoàn tiền/ })).toHaveCount(0);

  await page.context().clearCookies();
  await signIn(page, GUEST_A);
  await page.goto(`/account/orders/${id}`);
  await expect(heading(page, "Đã hoàn tiền cọc")).toBeVisible();
  await expect(page.getByText("Mã giao dịch: FT26362001")).toBeVisible();
});

test("showroom hủy đơn: khách đọc được lý do và được hoàn tiền", async ({
  page,
}) => {
  const id = await payDeposit(page);
  await openAsStaff(page, id);
  await page.getByRole("button", { name: "Hủy đơn" }).click();
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", { name: "Hủy đơn" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/Lý do hủy/).fill("Xe cần sửa lại sơn");
  await confirm.click();
  await expect(page.getByRole("status")).toContainText("Đã hủy đơn, VNPay");

  await page.context().clearCookies();
  await signIn(page, GUEST_A);
  await page.goto(`/account/orders/${id}`);
  await expect(heading(page, "Đã hoàn tiền cọc")).toBeVisible();
  await expect(page.getByText("Lý do: Xe cần sửa lại sơn")).toBeVisible();
});

test("ghi nhận xe đã bán", async ({ page }) => {
  await openAsStaff(page, await payDeposit(page));
  await page.getByRole("button", { name: "Đã bán xe" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Đã bán xe" })
    .click();
  await expect(page.getByRole("status")).toContainText("Đã ghi nhận");
  await expect(page.getByRole("button", { name: "Hủy đơn" })).toHaveCount(0);
  expect(await carStatus()).toBe("sold");
});

test("admin đổi quy định cọc; nhân viên và khách không đổi được", async ({
  page,
}) => {
  const save = async (percent: string, max: string, minutes: string) => {
    await page.goto("/admin/orders");
    await page.getByLabel("Tiền cọc (% giá xe)").fill(percent);
    await page.getByLabel("Tiền cọc tối đa (triệu đồng)").fill(max);
    await page.getByLabel("Giữ xe khi thanh toán (phút)").fill(minutes);
    await page.getByRole("button", { name: "Lưu quy định" }).click();
    await expect(page.getByRole("status")).toContainText("Đã lưu quy định");
  };
  await signIn(page, ADMIN);
  await save("7", "60", "20");
  try {
    await page.goto("/deposit-terms");
    await expect(page.getByText("hiện là 7%")).toContainText("60.000.000");
    await expect(page.getByText("giữ cho bạn 20 phút")).toBeVisible();
  } finally {
    await save("5", "50", "15");
  }

  await page.context().clearCookies();
  await signIn(page, STAFF);
  await page.goto("/admin/orders");
  await expect(heading(page, "Đơn đặt cọc")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Tất cả/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Lưu quy định" })).toHaveCount(
    0,
  );
  await page.context().clearCookies();
  await signIn(page, GUEST_A);
  await page.goto("/admin/orders");
  await expect(page.getByText("Không tìm thấy trang")).toBeVisible();
});
