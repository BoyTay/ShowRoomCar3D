"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loadPublicCar } from "@/lib/catalog/load-car";
import { allowInquiry } from "@/lib/rate-limit";
import { createAdminSupabase } from "@/lib/supabase/admin";

const input = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  phone: z
    .string()
    .transform((v) => v.replace(/[\s.()-]/g, ""))
    .refine((v) => v === "" || /^\+?[0-9]{9,15}$/.test(v)),
  message: z.string().trim().min(1).max(2000),
});
export type InquiryField = keyof z.infer<typeof input>;

export type InquiryState =
  | { sent: true }
  | { sent: false; error: InquiryField | "too_fast" | "failed" }
  | null;

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** A question from anyone, with or without an account; staff read it in /admin. */
export async function sendInquiry(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  // Out of sight on the page: only a script fills it in. It is told all went well.
  if (field(formData, "website")) return { sent: true };

  const parsed = input.safeParse({
    name: field(formData, "name"),
    email: field(formData, "email").trim(),
    phone: field(formData, "phone"),
    message: field(formData, "message"),
  });
  if (!parsed.success)
    return {
      sent: false,
      error: parsed.error.issues[0]!.path[0] as InquiryField,
    };
  if (!(await allowInquiry(parsed.data.email)))
    return { sent: false, error: "too_fast" };

  const slug = field(formData, "car");
  const [user, detail] = await Promise.all([
    getCurrentUser(),
    slug ? loadPublicCar(slug) : null,
  ]);
  const { error } = await createAdminSupabase()
    .from("inquiries")
    .insert({
      ...parsed.data,
      phone: parsed.data.phone || null,
      car_id: detail?.car.id ?? null,
      user_id: user?.id ?? null,
    });
  if (error) {
    console.error("sendInquiry failed", error);
    return { sent: false, error: "failed" };
  }
  return { sent: true };
}
