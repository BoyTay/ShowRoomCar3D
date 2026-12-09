import { expect, test } from "vitest";
import { mapAuthError } from "@/lib/auth/errors";

test.each([
  ["invalid_credentials", "invalidCredentials"],
  ["email_not_confirmed", "emailNotConfirmed"],
  ["weak_password", "weakPassword"],
  ["over_request_rate_limit", "rateLimited"],
  ["over_email_send_rate_limit", "rateLimited"],
  ["something_new", "generic"],
  [undefined, "generic"],
])("maps Supabase auth error code %s to %s", (code, key) => {
  expect(mapAuthError(code)).toBe(key);
});
