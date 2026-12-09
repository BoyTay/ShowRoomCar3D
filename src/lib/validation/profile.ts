import { z } from "zod";
import { routing } from "@/i18n/routing";

export const profileSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[0-9]{9,15}$/.test(v))
    .transform((v) => (v === "" ? null : v)),
  locale: z.enum(routing.locales),
});

export type ProfileInput = z.input<typeof profileSchema>;
