"use server";

import { getLocale } from "next-intl/server";
import { redirect as nextRedirect } from "next/navigation";
import { getPathname, redirect } from "@/i18n/navigation";
import { CURRENT_TERMS_VERSION } from "@/lib/auth/consent";
import { type AuthErrorKey, mapAuthError } from "@/lib/auth/errors";
import { safeNextPath } from "@/lib/auth/safe-next";
import { allow, allowLogin, allowMail, clearLogin } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/site-url";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  loginSchema,
  newPasswordSchema,
  registerSchema,
  resetRequestSchema,
} from "@/lib/validation/auth";

export type FormState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; error: AuthErrorKey; email?: string };

const field = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** Localized path for the current request, e.g. "/en/account/profile". */
async function localPath(href: string) {
  return getPathname({ href, locale: await getLocale() });
}

/** Callback URL that lands the user on `next` after the auth server redirects back. */
async function callbackUrl(next: string) {
  return absoluteUrl(
    `/auth/callback?next=${encodeURIComponent(await localPath(next))}`,
  );
}

export async function registerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    email: field(formData, "email"),
    password: field(formData, "password"),
    fullName: field(formData, "fullName"),
    acceptTerms: formData.get("acceptTerms") === "on",
  });
  if (!parsed.success) return { status: "error", error: "invalidInput" };
  if (!(await allowMail(parsed.data.email)))
    return { status: "error", error: "rateLimited" };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        terms_version: CURRENT_TERMS_VERSION,
      },
      emailRedirectTo: await callbackUrl("/account/profile"),
    },
  });
  // An already-registered email also "succeeds": Supabase does not reveal which emails exist.
  if (error) return { status: "error", error: mapAuthError(error.code) };
  return { status: "success" };
}

export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: field(formData, "email"),
    password: field(formData, "password"),
  });
  if (!parsed.success)
    return {
      status: "error",
      error: "invalidInput",
      email: field(formData, "email"),
    };

  if (!(await allowLogin(parsed.data.email)))
    return {
      status: "error",
      error: "rateLimited",
      email: parsed.data.email,
    };

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error)
    return {
      status: "error",
      error: mapAuthError(error.code),
      email: parsed.data.email,
    };

  await clearLogin(parsed.data.email);
  const locale = await getLocale();
  const fallback = getPathname({ href: "/account/profile", locale });
  nextRedirect(safeNextPath(field(formData, "next"), fallback));
}

export async function googleAction(formData: FormData): Promise<void> {
  const supabase = await createServerSupabase();
  const next = safeNextPath(
    field(formData, "next"),
    await localPath("/account/profile"),
  );
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: absoluteUrl(
        `/auth/callback?next=${encodeURIComponent(next)}`,
      ),
    },
  });
  if (error || !data.url) {
    redirect({
      href: { pathname: "/login", query: { error: "callback" } },
      locale: await getLocale(),
    });
    return;
  }
  nextRedirect(data.url);
}

export async function resendConfirmationAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse({
    email: field(formData, "email"),
  });
  if (!parsed.success) return { status: "error", error: "invalidInput" };
  if (!(await allowMail(parsed.data.email)))
    return { status: "error", error: "rateLimited" };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: await callbackUrl("/account/profile") },
  });
  if (error) return { status: "error", error: mapAuthError(error.code) };
  return { status: "success" };
}

export async function resetRequestAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse({
    email: field(formData, "email"),
  });
  if (!parsed.success) return { status: "error", error: "invalidInput" };
  if (!(await allowMail(parsed.data.email)))
    return { status: "error", error: "rateLimited" };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: await callbackUrl("/reset/update"),
    },
  );
  // Same answer whether or not the email exists; only surface rate limiting.
  if (error && mapAuthError(error.code) === "rateLimited") {
    return { status: "error", error: "rateLimited" };
  }
  return { status: "success" };
}

export async function updatePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({
    password: field(formData, "password"),
    confirm: field(formData, "confirm"),
  });
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((i) => i.path[0] === "confirm");
    return {
      status: "error",
      error: mismatch ? "passwordMismatch" : "invalidInput",
    };
  }
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return { status: "error", error: "unauthenticated" };
  if (!(await allow("password", String(data.claims.sub))))
    return { status: "error", error: "rateLimited" };

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) return { status: "error", error: mapAuthError(error.code) };
  return { status: "success" };
}

export async function acceptTermsAction(formData: FormData): Promise<void> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  const locale = await getLocale();
  if (typeof sub !== "string") {
    redirect({ href: "/login", locale });
    return;
  }
  await supabase
    .from("profiles")
    .update({
      terms_accepted_at: new Date().toISOString(),
      terms_version: CURRENT_TERMS_VERSION,
    })
    .eq("id", sub);
  nextRedirect(
    safeNextPath(
      field(formData, "next"),
      getPathname({ href: "/account/profile", locale }),
    ),
  );
}
