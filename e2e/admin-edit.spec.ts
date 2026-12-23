import { expect, test, type Page } from "@playwright/test";
import {
  ADMIN,
  adminClient,
  randomToken,
  SEED_PASSWORD,
  signIn,
  STAFF,
} from "./helpers/supabase";

const undo = async (page: Page) => {
  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await expect(page.getByText("Đã hoàn tác.")).toBeVisible();
};

async function carId(slug: string) {
  const { data, error } = await adminClient()
    .from("cars")
    .select("id")
    .eq("slug", slug)
    .single();
  expect(error).toBeNull();
  return data!.id;
}

test("sửa xe: một nút Lưu cho mọi mục, xem trước theo lúc gõ, hỏi lại khi rời trang", async ({
  page,
}) => {
  const id = await carId("kestralis-k9-2024");
  const before = await adminClient()
    .from("cars")
    .select("price, car_specs(horsepower)")
    .eq("id", id)
    .single();
  try {
    await signIn(page, STAFF);
    await page.goto(`/admin/cars/${id}`);
    const preview = page.getByRole("complementary", { name: "Khách sẽ thấy" });
    const save = page.getByRole("button", { name: "Lưu", exact: true });
    await expect(save).toBeDisabled();

    await page.getByLabel("Giá (VND)").fill("17300000000");
    await expect(preview.getByText(/17\.300\.000\.000/)).toBeVisible();
    await page.getByRole("tab", { name: "Thông số" }).click();
    await page.getByLabel("Công suất (hp)").fill("512");
    await expect(preview.getByText("512 hp")).toBeVisible();

    // Leaving asks first, and "no" stays with everything typed.
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("link", { name: "Về danh sách xe" }).click();
    await expect(page.getByLabel("Công suất (hp)")).toHaveValue("512");

    // A field the browser refuses brings its own tab forward.
    await page.getByRole("tab", { name: /^Thông tin/ }).click();
    await page.getByLabel("Slug (đường dẫn)").fill("");
    await page.getByRole("tab", { name: "Ảnh", exact: true }).click();
    await save.click();
    await expect(page.getByLabel("Slug (đường dẫn)")).toBeFocused();
    await page.getByLabel("Slug (đường dẫn)").fill("kestralis-k9-2024");

    await save.click();
    await expect(page.getByText("Đã lưu.")).toBeVisible();
    await expect(save).toBeDisabled();
    await page.reload();
    await expect(page.getByLabel("Giá (VND)")).toHaveValue("17300000000");
    await page.getByRole("tab", { name: "Thông số" }).click();
    await expect(page.getByLabel("Công suất (hp)")).toHaveValue("512");
  } finally {
    const db = adminClient();
    await db.from("cars").update({ price: before.data!.price }).eq("id", id);
    const specs = [before.data!.car_specs].flat()[0];
    await db
      .from("car_specs")
      .update({ horsepower: specs?.horsepower ?? null })
      .eq("car_id", id);
  }
});

test("ảnh xe: kéo thả, nút mũi tên, hoàn tác", async ({ page }) => {
  const id = await carId("orvenne-vesper-2025");
  const db = adminClient();
  const url = (n: number) => `/media/cars/e2e-order/${n}.webp`;
  const { error } = await db.from("car_media").insert(
    [1, 2, 3].map((n) => ({
      car_id: id,
      type: "image" as const,
      url: url(n),
      sort_order: n,
      credit: `E2E ${n}`,
    })),
  );
  expect(error).toBeNull();
  const order = async () =>
    (
      await db
        .from("car_media")
        .select("credit")
        .eq("car_id", id)
        .like("url", "/media/cars/e2e-order/%")
        .order("sort_order")
    )
      .data!.map((m) => m.credit?.slice(-1))
      .join("");
  try {
    await signIn(page, STAFF);
    await page.goto(`/admin/cars/${id}`);
    await page.getByRole("tab", { name: "Ảnh", exact: true }).click();
    const tile = (n: number) =>
      page
        .getByRole("listitem")
        .filter({ hasText: `E2E ${n}` })
        .locator("[draggable=true]");
    await tile(3).dragTo(tile(1));
    await expect(page.getByText("Đã đổi thứ tự ảnh.")).toBeVisible();
    await expect.poll(order).toBe("312");
    await undo(page);
    await expect.poll(order).toBe("123");
    await page.getByRole("button", { name: "Chuyển mục 1 ra sau" }).click();
    await expect.poll(order).toBe("213");

    await page.getByRole("button", { name: "Xoá mục 1" }).click();
    const ask = page.getByRole("alertdialog", { name: "Xoá mục 1?" });
    await ask.getByRole("button", { name: "Huỷ" }).click();
    await expect(ask).toBeHidden();
    expect(await order()).toBe("213");
  } finally {
    await db
      .from("car_media")
      .delete()
      .eq("car_id", id)
      .like("url", "/media/cars/e2e-order/%");
  }
});

test("hãng: thêm và sửa ngay cạnh danh sách", async ({ page }) => {
  const token = randomToken();
  try {
    await signIn(page, STAFF);
    await page.goto("/admin/brands");
    await expect(
      page.getByRole("listitem").filter({ hasText: "Solvane" }),
    ).toContainText("1 mẫu, 1 xe");
    await page.getByRole("link", { name: "Thêm hãng" }).click();
    const panel = page.getByRole("region", { name: "Thêm hãng" });
    await expect(
      panel.getByRole("heading", { name: "Thêm hãng" }),
    ).toBeFocused();
    await panel.getByLabel("Tên").fill(`Hãng ${token}`);
    await panel.getByLabel("Slug (đường dẫn)").fill(`e2e-${token}`);
    await panel.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(
      page.getByRole("listitem").filter({ hasText: `Hãng ${token}` }),
    ).toContainText("0 mẫu, 0 xe");
    await page.getByRole("link", { name: `Sửa Hãng ${token}` }).click();
    const edit = page.getByRole("region", { name: `Sửa Hãng ${token}` });
    await edit.getByLabel("Quốc gia").fill("VN");
    await edit.getByRole("button", { name: "Lưu" }).click();
    await expect(edit.getByText("Đã lưu.")).toBeVisible();
    await edit.getByRole("link", { name: "Đóng" }).click();
    await expect(edit).toHaveCount(0);
  } finally {
    await adminClient().from("brands").delete().eq("slug", `e2e-${token}`);
  }
});

test("người dùng: hỏi lại trước khi đổi quyền", async ({ page }) => {
  const db = adminClient();
  const email = `e2e-role-${randomToken()}@showroom.test`;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: SEED_PASSWORD,
    email_confirm: true,
  });
  expect(error).toBeNull();
  const id = data.user!.id;
  const role = async () =>
    (await db.from("profiles").select("role").eq("id", id).single()).data?.role;
  try {
    await signIn(page, ADMIN);
    await page.goto(`/admin/users?q=${encodeURIComponent(email)}`);
    const row = page.getByRole("listitem").filter({ hasText: email });
    const open = row.getByRole("button", { name: /^Đổi quyền/ });
    await open.click();
    const ask = page.getByRole("alertdialog");
    await expect(
      ask.getByRole("button", { name: /^Đổi thành/ }),
    ).toBeDisabled();
    await ask.getByRole("radio", { name: /^Nhân viên/ }).check();
    await page.keyboard.press("Escape");
    await expect(ask).toBeHidden();
    await expect(open).toBeFocused();
    expect(await role()).toBe("customer");

    await open.click();
    await ask.getByRole("radio", { name: /^Nhân viên/ }).check();
    await ask.getByRole("button", { name: "Đổi thành Nhân viên" }).click();
    await expect(page.getByText(/giờ là Nhân viên\.$/)).toBeVisible();
    await expect(row.getByText("Nhân viên", { exact: true })).toBeVisible();
    expect(await role()).toBe("staff");
  } finally {
    await db.auth.admin.deleteUser(id);
  }
});
