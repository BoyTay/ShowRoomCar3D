import { z } from "zod";

const notSecret = (key: string) =>
  !key.startsWith("sb_secret_") && !key.includes("service_role");

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1)
    .refine(notSecret, { message: "secret key in public env" }),
  NEXT_PUBLIC_SITE_URL: z.url(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
}

export function parsePublicEnv(
  raw: Record<string, string | undefined>,
): PublicEnv {
  const result = publicEnvSchema.safeParse(raw);
  if (!result.success)
    throw new Error(`Invalid public env: ${formatIssues(result.error)}`);
  return result.data;
}

let cached: PublicEnv | undefined;

/** Public env, validated on first use. Each variable is written out so Next.js can inline it. */
export function publicEnv(): PublicEnv {
  cached ??= parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
  return cached;
}
