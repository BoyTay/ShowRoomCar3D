/** Version of the terms/privacy text users accept. Bump it to ask everyone again. */
export const CURRENT_TERMS_VERSION = "2026-12";

export function needsConsent(profile: {
  terms_version: string | null;
}): boolean {
  return profile.terms_version !== CURRENT_TERMS_VERSION;
}
