"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { CURRENCY_COOKIE, parseCurrency } from "@/lib/currency";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Stores the display currency; unknown values are stored as VND. */
export async function setCurrency(formData: FormData) {
  const raw = formData.get("currency");
  const currency = parseCurrency(typeof raw === "string" ? raw : undefined);
  const store = await cookies();
  store.set(CURRENCY_COOKIE, currency, {
    path: "/",
    sameSite: "lax",
    maxAge: ONE_YEAR_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
}
