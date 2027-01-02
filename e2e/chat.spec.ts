import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addCar, removeCars } from "./helpers/orders";
import { adminClient, GUEST_A, signIn, STAFF } from "./helpers/supabase";

async function clearChats() {
  const db = adminClient();
  const { data } = await db
    .from("profiles")
    .select("id")
    .eq("email", GUEST_A)
    .single()
    .throwOnError();
  await db
    .from("conversations")
    .delete()
    .eq("customer_id", data!.id)
    .throwOnError();
}
test.beforeEach(clearChats);
test.afterEach(clearChats);

async function expectNoViolations(page: Page) {
  // Colours on their way to another one are not what is checked.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations).toEqual([]);
}

const opener = (page: Page) =>
  page.getByRole("button", { name: /^Chat với showroom/ });

const toStaff = (page: Page) => page.getByRole("radio", { name: "Nhân viên" });
const toBot = (page: Page) =>
  page.getByRole("radio", { name: "Trợ lý tự động" });
const clearLimits = () =>
  adminClient()
    .from("rate_limits")
    .delete()
    .or("key.like.chat%,key.like.bot%")
    .throwOnError();

test("khách và nhân viên chat với nhau, hai bên thấy ngay", async ({
  page,
  browser,
}) => {
  await signIn(page, GUEST_A);
  await page.goto("/cars");
  await opener(page).click();
  const chat = page.getByRole("dialog", { name: "Chat với showroom" });
  await toStaff(page).check();
  const field = chat.getByLabel("Tin nhắn của bạn");
  await field.fill("Xe này còn không?");
  await field.press("Enter");
  await expect(chat.getByRole("log")).toContainText("Xe này còn không?");
  await expect(field).toHaveValue("");
  await expectNoViolations(page);

  const office = await browser.newContext({ locale: "vi-VN" });
  const desk = await office.newPage();
  await signIn(desk, STAFF);
  await desk.goto("/admin");
  await desk.getByRole("link", { name: /đang chờ trả lời chat/ }).click();
  await expect(desk).toHaveURL(/\/admin\/chats$/);
  await expect(opener(desk)).toHaveCount(0);
  const row = desk.getByRole("main").getByRole("listitem");
  await expect(row).toContainText("Xe này còn không?");
  await expectNoViolations(desk);
  await row.getByRole("link").click();
  await expect(
    desk.getByText("Khách đang chờ trả lời", { exact: true }),
  ).toBeVisible();
  // The customer sees that it was read, without loading the page again.
  await expect(chat.getByRole("log")).toContainText("đã xem");

  const answer = desk.getByLabel("Tin nhắn của bạn");
  await answer.fill("Dạ còn ạ.\nMời anh ghé xem.");
  await desk.getByRole("button", { name: "Gửi tin nhắn" }).click();
  await expect(desk.getByText("Đã trả lời", { exact: true })).toBeVisible();
  await expectNoViolations(desk);
  await expect(chat.getByRole("log")).toContainText("Mời anh ghé xem.");
  await expect(desk.getByRole("log")).toContainText("đã xem");

  // Closed, the button counts what comes in.
  await page.keyboard.press("Escape");
  await expect(opener(page)).toBeFocused();
  await answer.fill("Showroom mở tới 17:00.");
  await answer.press("Enter");
  await expect(opener(page)).toHaveAccessibleName(
    "Chat với showroom, 1 tin chưa đọc",
  );
  await page.reload();
  await expect(opener(page)).toHaveAccessibleName(
    "Chat với showroom, 1 tin chưa đọc",
  );
  await opener(page).click();
  await expect(chat.getByRole("log")).toContainText("Showroom mở tới 17:00.");

  // A last word that needs no answer.
  await field.fill("Cảm ơn bạn");
  await chat.getByRole("button", { name: "Gửi tin nhắn" }).click();
  await expect(desk.getByRole("log")).toContainText("Cảm ơn bạn");
  await desk.getByRole("button", { name: "Không cần trả lời" }).click();
  await expect(desk.getByText("Đã chuyển sang mục Đã trả lời.")).toBeVisible();
  await desk.goto("/admin/chats");
  await expect(desk.getByText("Không có khách nào đang chờ.")).toBeVisible();
  await office.close();
});

test("khách chưa đăng nhập được mời đăng nhập rồi quay lại trang cũ", async ({
  page,
}) => {
  await page.goto("/compare");
  await opener(page).click();
  const chat = page.getByRole("dialog", { name: "Chat với showroom" });
  await toStaff(page).check();
  await expectNoViolations(page);
  await chat.getByRole("link", { name: "Đăng nhập để chat" }).click();
  await expect(page).toHaveURL(/\/login\?next=%2Fcompare$/);
  await expect(chat).toHaveCount(0);
});

test("gửi quá nhanh thì bị chặn, nội dung vẫn còn", async ({ page }) => {
  await signIn(page, GUEST_A);
  await page.goto("/cars");
  await opener(page).click();
  const chat = page.getByRole("dialog", { name: "Chat với showroom" });
  await toStaff(page).check();
  const field = chat.getByLabel("Tin nhắn của bạn");
  const alert = chat.getByRole("alert");
  for (let i = 1; i <= 21 && !(await alert.isVisible()); i++) {
    await field.fill(`Tin ${i}`);
    await field.press("Enter");
    await expect(
      alert.or(chat.getByRole("log").getByText(new RegExp(`Tin ${i}$`))),
    ).toBeVisible();
  }
  await expect(alert).toContainText("Bạn gửi quá nhanh");
  await expect(field).toHaveValue(/^Tin \d+$/);
  await clearLimits();
});

test("trợ lý hỏi trước khi gửi cho AI, rồi trả lời từ dữ liệu", async ({
  page,
}) => {
  await clearLimits();
  await page.goto("/cars");
  await opener(page).click();
  const chat = page.getByRole("dialog", { name: "Chat với showroom" });
  const log = chat.getByRole("log");
  const field = chat.getByLabel("Tin nhắn của bạn");
  await expect(chat.getByText("sẽ được gửi tới AI thử nghiệm")).toBeVisible();
  await expect(field).toHaveCount(0);
  await expectNoViolations(page);
  await chat.getByRole("button", { name: "Đồng ý dùng AI" }).click();
  await expect(field).toBeFocused();

  await field.fill("Có xe nào đẹp?");
  await field.press("Enter");
  await expect(log).toContainText(/Trả lời từ AI, lượt 1\. .+ giá [\d.]+/);
  await expect(field).toHaveValue("");
  await field.fill("Còn xe khác không?");
  await field.press("Enter");
  // The earlier question and answer went along.
  await expect(log).toContainText("Trả lời từ AI, lượt 3.");
  await expectNoViolations(page);

  // A made-up price never shows, and a used-up quota still gets an answer.
  await field.fill("Xe giảm giá không?");
  await field.press("Enter");
  await expect(log).toContainText("Xe tại showroom:");
  await expect(log).not.toContainText("1.000.000 ₫.");
  await field.fill("quá tải, cho hỏi cách đặt cọc");
  await field.press("Enter");
  await expect(log).toContainText("bấm Đặt cọc");

  // That a car is taken is added when the model leaves it out.
  const car = await addCar();
  try {
    await adminClient()
      .from("cars")
      .update({ status: "reserved" })
      .eq("id", car.id)
      .throwOnError();
    await field.fill("Kể xe đã cọc");
    await field.press("Enter");
    await expect(log).toContainText(/Lưu ý, .+: Đã đặt cọc\./);
  } finally {
    await removeCars([car.id]);
  }

  // The choice is kept, and can be taken back.
  await page.reload();
  await opener(page).click();
  await expect(field).toBeFocused();
  await chat.getByRole("button", { name: "Ngừng dùng AI" }).click();
  await field.fill("Showroom ở đâu?");
  await field.press("Enter");
  await expect(log).toContainText("5 Khe Sanh");
  await expect(log).not.toContainText("Trả lời từ AI");
  // Agreeing again does not send what was asked without AI.
  await chat.getByRole("button", { name: "Dùng AI", exact: true }).click();
  await field.fill("Xe nào mới?");
  await field.press("Enter");
  await expect(log).toContainText("Trả lời từ AI, lượt 1.");
});

test("trợ lý chuyển câu hỏi cho nhân viên, khách đăng nhập xem lại được", async ({
  page,
}) => {
  await clearLimits();
  await signIn(page, GUEST_A);
  await page.goto("/cars");
  await opener(page).click();
  const chat = page.getByRole("dialog", { name: "Chat với showroom" });
  const log = chat.getByRole("log");
  const field = chat.getByLabel("Tin nhắn của bạn");
  await chat.getByRole("button", { name: "Đồng ý dùng AI" }).click();
  await field.fill("Có bán trả góp không?");
  await field.press("Enter");
  await expect(log).toContainText("Nhân viên sẽ tư vấn trả góp cho bạn.");
  await expect(log).not.toContainText("STAFF");
  await chat.getByRole("button", { name: "Hỏi nhân viên" }).click();
  await expect(field).toHaveValue("Có bán trả góp không?");
  await expect(field).toBeFocused();
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(log).toContainText("Có bán trả góp không?");
  await expect(log).not.toContainText("tư vấn trả góp");

  await page.reload();
  await opener(page).click();
  // Back to the staff, who now have the question; the assistant is one step away.
  await expect(log).not.toContainText("tư vấn trả góp");
  await toBot(page).check();
  await expect(log).toContainText("Nhân viên sẽ tư vấn trả góp cho bạn.");
});
