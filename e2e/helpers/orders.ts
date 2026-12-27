import { expect, type Page } from "@playwright/test";
import {
  adminClient,
  GUEST_A,
  randomToken,
  SOLVANE_MODEL_ID,
} from "./supabase";

/**
 * A published car of its own for a test: pages cache a car's status, and
 * nothing tells them when a test cleans up in the database.
 */
export async function addCar() {
  const slug = `e2e-coc-${randomToken()}`;
  const { data } = await adminClient()
    .from("cars")
    .insert({
      model_id: SOLVANE_MODEL_ID,
      slug,
      year: 2025,
      price: 10_000_000_000,
      condition: "new",
      fuel_type: "petrol",
      is_published: true,
    })
    .select("id, slug")
    .single()
    .throwOnError();
  return data!;
}

export async function removeCars(ids: string[]) {
  await adminClient().from("cars").delete().in("id", ids).throwOnError();
}

/** Throws away the test customer's orders, which frees their cars. */
export async function clearOrders(email = GUEST_A) {
  const db = adminClient();
  const { data: user } = await db
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single()
    .throwOnError();
  await db
    .from("notifications")
    .delete()
    .eq("user_id", user!.id)
    .in("type", [
      "deposit_paid",
      "deposit_refunded",
      "order_cancelled",
      "booking_confirmed",
      "booking_moved",
      "booking_rejected",
    ])
    .throwOnError();
  const { data: orders } = await db
    .from("orders")
    .select("id")
    .eq("user_id", user!.id)
    .throwOnError();
  const ids = orders!.map((o) => o.id);
  if (ids.length === 0) return;
  // The car follows the order's status, so end the order before deleting it.
  await db
    .from("orders")
    .update({ status: "cancelled" })
    .in("id", ids)
    .in("status", ["pending_payment", "deposit_paid"])
    .throwOnError();
  await db.from("payments").delete().in("order_id", ids).throwOnError();
  await db.from("orders").delete().in("id", ids).throwOnError();
}

/** In the open deposit dialog: accept the terms and go to the gateway. */
export async function agreeAndPay(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Thanh toán qua VNPay" }).click();
  await expect(
    page.getByRole("heading", { name: "Cổng thanh toán giả" }),
  ).toBeVisible();
}

/** From a car's page to the stand-in gateway. */
export async function openGateway(page: Page, car: string) {
  await page.goto(car);
  await page.getByRole("button", { name: "Đặt cọc" }).click();
  await agreeAndPay(page);
}
