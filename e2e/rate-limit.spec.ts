import { expect, test } from "@playwright/test";
import { randomToken } from "./helpers/supabase";

test("sai mật khẩu quá nhiều lần thì phải chờ", async ({ page }) => {
  // An account of nobody: the limit is per email, so other tests can sign in.
  const email = `e2e-limit-${randomToken()}@showroom.test`;
  await page.goto("/login");
  const tryOnce = async (message: string) => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Mật khẩu").fill("wrong-password");
    const answer = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().includes("/login"),
    );
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await (await answer).finished();
    await expect(page.getByText(message)).toBeVisible();
  };
  for (let i = 0; i < 10; i++) await tryOnce("Email hoặc mật khẩu không đúng.");
  await tryOnce("Bạn thao tác quá nhanh.");
});
