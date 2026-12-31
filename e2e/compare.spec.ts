import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const K9 = "Kestralis K9 2024";
const SOLVANE = "Solvane Aria GT 2025";

test("chọn xe trong danh sách, so sánh, bỏ bớt và thêm lại", async ({
  page,
}) => {
  await page.goto("/cars");
  const bar = page.getByRole("region", { name: "Xe đang chọn để so sánh" });
  const pick = (name: string) =>
    page.getByRole("button", { name: `So sánh ${name}`, exact: true });
  await expect(pick(K9)).toBeVisible();
  await expect(bar).toHaveCount(0);

  await pick(K9).click();
  await expect(pick(K9)).toHaveAttribute("aria-pressed", "true");
  await expect(bar).toContainText("Đã chọn 1/3 xe");
  await expect(bar.getByRole("link")).toHaveCount(0);
  await pick(SOLVANE).click();
  await pick("Talvik Lumen E 2026").click();
  // Three is all: the others wait until one is taken out.
  await expect(pick("Merovic Nox 2024")).toBeDisabled();
  await bar
    .getByRole("button", { name: "Bỏ Talvik Lumen E 2026 khỏi so sánh" })
    .click();
  await expect(pick("Merovic Nox 2024")).toBeEnabled();

  // Kept over a reload.
  await page.reload();
  await expect(bar).toContainText("Đã chọn 2/3 xe");
  await bar.getByRole("link", { name: "So sánh ngay" }).click();
  await expect(page).toHaveURL(
    /\/compare\?car=kestralis-k9-2024&car=solvane-aria-gt-2025$/,
  );

  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveCount(2);
  await expect(table.getByRole("row", { name: /Công suất/ })).toContainText(
    "510 hp",
  );
  const body = table.getByRole("row", { name: /Kiểu thân xe/ });
  const power = table.getByRole("row", { name: /Công suất/ });
  const onlyDifferent = page.getByLabel("Chỉ hiện điểm khác nhau");
  await expect(power).toContainText("Tốt nhất");
  await expect(body).toBeVisible();
  await onlyDifferent.check();
  await expect(body).toBeHidden();
  await expect(power).toBeVisible();

  await page.getByRole("link", { name: `Bỏ ${K9} khỏi so sánh` }).click();
  await expect(page).toHaveURL(/\/compare\?car=solvane-aria-gt-2025$/);
  await expect(table.getByRole("columnheader")).toHaveCount(1);
  await page.getByRole("link", { name: "Thêm xe" }).click();
  await expect(page).toHaveURL(/\/cars$/);
  await expect(bar).toContainText("Đã chọn 1/3 xe");
  await expect(pick(K9)).toHaveAttribute("aria-pressed", "false");
});

test("mở đường dẫn so sánh người khác gửi, có xe không còn", async ({
  page,
}) => {
  await page.goto(
    "/compare?car=kestralis-k9-2024&car=khong-co-xe-nay&car=solvane-aria-gt-2025",
  );
  await expect(page.getByRole("columnheader")).toHaveCount(2);
  await expect(page.getByText(/không còn trưng bày/)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("điện thoại: chọn từ trang xe, trang không tràn ngang", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare");
  await expect(page.getByText("Chưa có xe nào để so sánh.")).toBeVisible();
  await page.goto("/cars/kestralis-k9-2024");
  await page.getByRole("button", { name: `So sánh ${K9}` }).click();
  await page.getByRole("link", { name: "Xem so sánh (1)" }).click();
  await expect(page.getByRole("columnheader")).toHaveCount(1);
  await page.goto(
    "/compare?car=kestralis-k9-2024&car=solvane-aria-gt-2025&car=talvik-lumen-e-2026",
  );
  await expect(page.getByRole("columnheader")).toHaveCount(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
