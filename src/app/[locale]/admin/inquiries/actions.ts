"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { staffOrNull } from "@/lib/admin/catalog-action";
import type { InquiryStatus } from "@/lib/inquiries/queries";
import { createServerSupabase } from "@/lib/supabase/server";

const input = z.object({
  id: z.uuid(),
  from: z.enum(["new", "in_progress", "closed"]),
  to: z.enum(["new", "in_progress", "closed"]),
});

export type MoveInquiryResult =
  { ok: true } | { ok: false; error: "forbidden" | "changed" | "failed" };

/** Moves a question on. `from` is what the page showed: a colleague may have been first. */
export async function moveInquiry(request: {
  id: string;
  from: InquiryStatus;
  to: InquiryStatus;
}): Promise<MoveInquiryResult> {
  if (!(await staffOrNull())) return { ok: false, error: "forbidden" };
  const parsed = input.safeParse(request);
  if (!parsed.success) return { ok: false, error: "failed" };
  const { id, from, to } = parsed.data;
  const db = await createServerSupabase();
  const { data, error } = await db
    .from("inquiries")
    .update({ status: to })
    .eq("id", id)
    .eq("status", from)
    .select("id");
  if (error) {
    console.error("moveInquiry failed", error);
    return { ok: false, error: "failed" };
  }
  refresh();
  return data.length > 0 ? { ok: true } : { ok: false, error: "changed" };
}
