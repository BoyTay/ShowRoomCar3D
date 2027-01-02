import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { addCar, clearOrders, removeCars } from "./helpers/orders";
import { adminClient, GUEST_A, signIn, STAFF } from "./helpers/supabase";

let car: { id: string; slug: string };
test.beforeEach(async () => {
  await clearOrders();
  car = await addCar();
});
test.afterEach(async () => {
  await removeCars([car.id]);
  await clearOrders();
});

const idOf = async (email: string) =>
  (
    await adminClient()
      .from("profiles")
      .select("id")
      .eq("email", email)
      .single()
      .throwOnError()
  ).data!.id;

test("khách thấy chuông báo ngay khi nhân viên xác nhận lịch lái thử", async ({
  page,
}) => {
  const db = adminClient();
  const start = new Date(Date.now() + 3 * 86_400_000);
  start.setUTCHours(3, 0, 0, 0);
  const { data: booking } = await db
    .from("test_drive_bookings")
    .insert({
      user_id: await idOf(GUEST_A),
      car_id: car.id,
      scheduled_at: start.toISOString(),
      ends_at: new Date(start.getTime() + 3_600_000).toISOString(),
    })
    .select("id")
    .single()
    .throwOnError();

  await signIn(page, GUEST_A);
  // The database confirms that it listens for this customer's rows. Only on the
  // page under test: the one after signing in may still open a socket of its own.
  const connected = new Promise<void>((resolve) => {
    page.on("websocket", (socket) =>
      socket.on("framereceived", ({ payload }) => {
        if (
          String(payload).includes("Subscribed to PostgreSQL") &&
          new URL(page.url()).pathname === "/cars"
        )
          resolve();
      }),
    );
  });
  await page.goto("/cars");
  const bell = page
    .getByRole("banner")
    .getByRole("link", { name: /Thông báo/ });
  await expect(bell).toHaveAccessibleName("Thông báo");
  await connected;

  await db
    .rpc("decide_test_drive", {
      p_booking: booking!.id,
      p_actor: await idOf(STAFF),
      p_to: "confirmed",
    })
    .throwOnError();
  // Without loading the page again.
  await expect(bell).toHaveAccessibleName("Thông báo, 1 chưa đọc");

  await bell.click();
  const item = page.getByRole("main").getByRole("listitem");
  await expect(item).toHaveCount(1);
  await expect(item).toContainText("Lịch lái thử đã được xác nhận");
  await expect(item).toContainText("Solvane Aria GT 2025");
  await expect(item).toContainText("10:00 đến 11:00");
  await expect(item.getByText("Mới", { exact: true })).toBeVisible();
  await expect(bell).toHaveAccessibleName("Thông báo");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  await page.reload();
  await expect(item).toHaveCount(1);
  await expect(item.getByText("Mới", { exact: true })).toHaveCount(0);
  await item.getByRole("link").click();
  await expect(page).toHaveURL(/\/account\/bookings$/);
});

test("chưa đăng nhập: không có chuông, trang thông báo đòi đăng nhập", async ({
  page,
}) => {
  await page.goto("/account/notifications");
  await expect(page).toHaveURL(/\/login\?next=/);
  await expect(
    page.getByRole("banner").getByRole("link", { name: /Thông báo/ }),
  ).toHaveCount(0);
});
