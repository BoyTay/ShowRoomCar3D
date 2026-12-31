import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addCar, removeCars } from "./helpers/orders";
import {
  ADMIN,
  adminClient,
  randomToken,
  SEED_PASSWORD,
  signIn,
} from "./helpers/supabase";

async function addCustomer() {
  const db = adminClient();
  const email = `e2e-xoa-${randomToken()}@showroom.test`;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: SEED_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: "Khách Xóa", terms_version: "e2e" },
  });
  expect(error).toBeNull();
  const id = data.user!.id;
  // The consent page asks anyone without the current terms.
  const { data: seeded } = await db
    .from("profiles")
    .select("terms_version")
    .eq("email", ADMIN)
    .single()
    .throwOnError();
  await db
    .from("profiles")
    .update({ terms_version: seeded!.terms_version, phone: "0912345678" })
    .eq("id", id)
    .throwOnError();
  return { id, email };
}

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
}

async function ask(page: Page) {
  await page.goto("/account/profile");
  await page.getByRole("button", { name: "Yêu cầu xóa tài khoản" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Gửi yêu cầu" })
    .click();
}

async function eraseAsAdmin(page: Page, email: string) {
  await page.context().clearCookies();
  await signIn(page, ADMIN);
  await page.goto("/admin");
  await page.getByRole("link", { name: /yêu cầu xóa tài khoản/ }).click();
  const row = page
    .getByRole("region", { name: "Yêu cầu xóa tài khoản" })
    .getByRole("listitem")
    .filter({ hasText: email });
  await expect(row).toBeVisible();
  await expectNoViolations(page);
  await row.getByRole("button", { name: /^Xóa tài khoản/ }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Xóa tài khoản" })
    .click();
  await expect(page.getByText(/^Đã xóa tài khoản của/)).toBeVisible();
  await expect(row).toHaveCount(0);
}

async function expectNoLogin(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("Email hoặc mật khẩu không đúng.")).toBeVisible();
}

test("khách yêu cầu xóa tài khoản, rút lại, rồi quản trị xóa hẳn", async ({
  page,
}) => {
  const db = adminClient();
  const { id, email } = await addCustomer();
  const picture = `${id}/avatar.png`;
  await db.storage
    .from("avatars")
    .upload(picture, Buffer.from("x"), { contentType: "image/png" });
  try {
    await signIn(page, email);
    await ask(page);
    const asked = page.getByText(/^Bạn đã yêu cầu xóa tài khoản ngày/);
    await expect(asked).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole("button", { name: "Rút lại yêu cầu" }).click();
    await expect(asked).toHaveCount(0);
    await ask(page);
    await expect(asked).toBeVisible();

    await eraseAsAdmin(page, email);
    const { data: left } = await db.from("profiles").select("id").eq("id", id);
    expect(left).toEqual([]);
    const { data: files } = await db.storage.from("avatars").list(id);
    expect(files).toEqual([]);
    await expectNoLogin(page, email);
  } finally {
    await db.storage.from("avatars").remove([picture]);
    await db.auth.admin.deleteUser(id);
  }
});

test("đơn đang giữ xe chặn yêu cầu; đơn cũ được giữ lại nhưng không còn tên khách", async ({
  page,
}) => {
  const db = adminClient();
  const { id, email } = await addCustomer();
  const car = await addCar();
  const { data: order } = await db
    .from("orders")
    .insert({
      user_id: id,
      car_id: car.id,
      total_price: 10_000_000_000,
      deposit_amount: 50_000_000,
      status: "deposit_paid",
    })
    .select("id")
    .single()
    .throwOnError();
  try {
    await signIn(page, email);
    await ask(page);
    await expect(
      page.getByRole("alertdialog").getByRole("alert"),
    ).toContainText("đơn đặt cọc chưa kết thúc");

    await db
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order!.id)
      .throwOnError();
    await ask(page);
    await expect(
      page.getByText(/^Bạn đã yêu cầu xóa tài khoản ngày/),
    ).toBeVisible();

    await eraseAsAdmin(page, email);
    await page.goto(`/admin/orders/${order!.id}`);
    await expect(page.getByText("Khách đã xóa tài khoản")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("0912345678");
    await expect(page.getByRole("main")).not.toContainText("@");
    await page.goto(`/admin/users?q=erased`);
    await expect(page.getByText("Không có người dùng nào khớp.")).toBeVisible();
    await expectNoLogin(page, email);
  } finally {
    await db.from("orders").delete().eq("id", order!.id);
    await removeCars([car.id]);
    await db.auth.admin.deleteUser(id);
  }
});
