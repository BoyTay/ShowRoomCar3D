import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

export const INQUIRY_STATUSES = ["new", "in_progress", "closed"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export const INQUIRIES_PAGE = 20;

/** One page of a tab: the longest waiting first, done ones latest first. */
export async function listInquiries(status: InquiryStatus, page: number) {
  const db = await createServerSupabase();
  const from = (page - 1) * INQUIRIES_PAGE;
  const { data, error } = await db
    .from("inquiries")
    .select(
      "id, name, email, phone, message, status, created_at, car:cars(id, slug, year, model:car_models(name, brand:brands(name)))",
    )
    .eq("status", status)
    .order("created_at", { ascending: status !== "closed" })
    .order("id")
    .range(from, from + INQUIRIES_PAGE - 1);
  if (error) throw new Error("inquiries read failed", { cause: error });
  return data;
}

export async function countInquiries(): Promise<Record<InquiryStatus, number>> {
  const db = await createServerSupabase();
  const counts = await Promise.all(
    INQUIRY_STATUSES.map(async (status) => {
      const { count, error } = await db
        .from("inquiries")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      if (error) throw new Error("inquiries count failed", { cause: error });
      return [status, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<InquiryStatus, number>;
}
