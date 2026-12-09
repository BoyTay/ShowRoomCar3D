import { expect, test } from "@playwright/test";
import { getLatestEmailLink } from "./helpers/mailpit";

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

  await page.getByRole("banner").getByLabel("Ngôn ngữ").selectOption("en");
  await expect(page).toHaveURL(/\/en\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
