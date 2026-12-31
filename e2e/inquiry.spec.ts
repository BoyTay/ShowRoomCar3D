import AxeBuilder from "@axe-core/playwright";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import {
  adminClient,
  GUEST_A,
  randomToken,
  signIn,
  STAFF,
} from "./helpers/supabase";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  expect(violations).toEqual([]);
}

let email: string;
test.beforeEach(() => {
  email = `e2e-ask-${randomToken()}@showroom.test`;
});
test.afterEach(async () => {
  await adminClient().from("inquiries").delete().eq("email", email);
});

const send = (page: Page) =>
  page.getByRole("main").getByRole("button", { name: "Gửi câu hỏi" });
const sent = (page: Page) => page.getByText("Đã gửi câu hỏi.");

test("khách chưa có tài khoản hỏi về một xe, nhân viên đọc và xử lý", async ({
  page,
}) => {
  await page.goto("/cars/solvane-aria-gt-2025");
  await page.getByRole("link", { name: "Hỏi về xe này" }).click();
  await expect(
    page.getByText("Bạn đang hỏi về xe Solvane Aria GT 2025."),
  ).toBeVisible();
  await page.getByLabel("Họ và tên").fill("Khách E2E");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/^Số điện thoại/).fill("12");
  await page.getByLabel("Câu hỏi của bạn").fill("Xe còn không?\nTôi ở Huế.");
  await send(page).click();
  await expect(page.getByText("Số điện thoại chưa đúng.")).toBeVisible();
  // What was typed is still there.
  await expect(page.getByLabel("Họ và tên")).toHaveValue("Khách E2E");
  await expectNoViolations(page);
  await page.getByLabel(/^Số điện thoại/).fill("0947 636 963");
  await send(page).click();
  await expect(sent(page)).toBeVisible();

  await signIn(page, STAFF);
  await page.goto("/admin");
  await page
    .getByRole("main")
    .getByRole("link", { name: /câu hỏi mới của khách/ })
    .click();
  const row = page.getByRole("listitem").filter({ hasText: email });
  await expect(row).toContainText("Xe còn không?");
  await expect(row.getByRole("link", { name: "0947636963" })).toBeVisible();
  await expect(
    row.getByRole("link", { name: "Solvane Aria GT 2025" }),
  ).toBeVisible();
  await expectNoViolations(page);
  await row.getByRole("button", { name: /^Đang xử lý/ }).click();
  await expect(row).toHaveCount(0);
  await page.goto("/admin/inquiries?show=in_progress");
  await row.getByRole("button", { name: /^Đã xong/ }).click();
  await expect(row).toHaveCount(0);
  await page.goto("/admin/inquiries?show=closed");
  await expect(row).toBeVisible();
});

test("khách đã đăng nhập không phải điền lại email, câu hỏi gắn với tài khoản", async ({
  page,
}) => {
  await signIn(page, GUEST_A);
  await page.goto("/contact");
  await expect(page.getByLabel("Email")).toHaveValue(GUEST_A);
  await page.getByLabel("Họ và tên").fill("Khách A");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Câu hỏi của bạn").fill("Showroom mở cửa mấy giờ?");
  await send(page).click();
  await expect(sent(page)).toBeVisible();
  const { data } = await adminClient()
    .from("inquiries")
    .select("user_id, car_id")
    .eq("email", email)
    .single();
  expect(data!.user_id).not.toBeNull();
  expect(data!.car_id).toBeNull();
});

test("gửi quá nhiều câu hỏi thì phải chờ, không gửi thẳng vào dữ liệu được", async ({
  page,
}) => {
  await page.goto("/contact");
  for (let i = 0; i < 6; i++) {
    if (i > 0) await page.reload();
    await page.getByLabel("Họ và tên").fill("Khách");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Câu hỏi của bạn").fill(`Câu ${i}`);
    await send(page).click();
    await expect(
      i < 5
        ? sent(page)
        : page.getByText("Bạn đã gửi nhiều câu hỏi liên tiếp."),
    ).toBeVisible();
  }

  const visitor = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  const { error } = await visitor
    .from("inquiries")
    .insert({ name: "x", email, message: "x" });
  expect(error?.code).toBe("42501");
});
