/** Translation keys under Auth.errors. */
export type AuthErrorKey =
  | "invalidInput"
  | "invalidCredentials"
  | "emailNotConfirmed"
  | "weakPassword"
  | "rateLimited"
  | "passwordMismatch"
  | "unauthenticated"
  | "callback"
  | "generic";

const BY_CODE: Record<string, AuthErrorKey> = {
  invalid_credentials: "invalidCredentials",
  email_not_confirmed: "emailNotConfirmed",
  weak_password: "weakPassword",
  over_request_rate_limit: "rateLimited",
  over_email_send_rate_limit: "rateLimited",
};

/** Maps a Supabase Auth error `code` to a user-facing message key. */
export function mapAuthError(code: string | undefined): AuthErrorKey {
  return (code && BY_CODE[code]) || "generic";
}
