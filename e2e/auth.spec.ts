import { expect, test } from "@playwright/test";
import { getLatestEmailLink } from "./helpers/mailpit";
import { chooseLanguage, openSettings } from "./helpers/settings";

test("đăng ký, xác minh email, đăng nhập, sửa hồ sơ", async ({ page }) => {
  const email = `e2e-${Date.now()}@showroom.test`;
  const startedAt = new Date(Date.now() - 1000);

  await page.goto("/register");
  await page.getByLabel("Họ và tên").fill("Khách E2E");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("Showroom!E2E2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByText("Hãy mở email chúng tôi vừa gửi")).toBeVisible();

  await page.goto(await getLatestEmailLink(email, { after: startedAt }));
  await expect(page).toHaveURL(/\/account\/profile$/);
  await expect(
    page.getByRole("heading", { name: "Tài khoản của tôi" }),
  ).toBeVisible();

  const name = page.getByLabel("Họ và tên");
  await expect(name).toHaveValue("Khách E2E");
  await name.fill("Khách E2E Đã Sửa");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText("Đã lưu thông tin.")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("Khách E2E Đã Sửa");
});

test("đổi ngôn ngữ giữ đường dẫn", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();

  await chooseLanguage(page, "English");
  await expect(page).toHaveURL(/\/en\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("quên mật khẩu: liên kết trong email mở trang đặt mật khẩu mới", async ({
  page,
}) => {
  const email = `e2e-reset-${Date.now()}@showroom.test`;
  // A fresh, confirmed account so the seed users keep their passwords.
  await page.goto("/register");
  await page.getByLabel("Họ và tên").fill("Khách Quên");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill("Showroom!E2E2026");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await page.goto(await getLatestEmailLink(email));
  await expect(page).toHaveURL(/\/account\/profile$/);
  await (
    await openSettings(page)
  )
    .getByRole("button", { name: "Đăng xuất" })
    .click();
  await expect(page.getByRole("link", { name: "Đăng nhập" })).toBeVisible();

  const requestedAt = new Date(Date.now() - 1000);
  await page.goto("/reset");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết" }).click();
  await expect(
    page.getByText("liên kết đặt lại mật khẩu đã được gửi"),
  ).toBeVisible();

  await page.goto(await getLatestEmailLink(email, { after: requestedAt }));
  await expect(page).toHaveURL(/\/reset\/update$/);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Showroom!E2E2027");
  await page.getByLabel("Nhập lại mật khẩu").fill("Showroom!E2E2027");
  await page.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByText("Đã đổi mật khẩu.")).toBeVisible();
});
