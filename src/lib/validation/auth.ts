import { z } from "zod";

const email = z.email().max(254);
const password = z.string().min(8).max(72);

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(1).max(100),
  acceptTerms: z.literal(true),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
});

export const resetRequestSchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "mismatch",
  });

export type RegisterInput = z.infer<typeof registerSchema>;
