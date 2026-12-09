import { expect, test } from "vitest";
import { CURRENT_TERMS_VERSION, needsConsent } from "@/lib/auth/consent";

test("a user who never consented needs consent", () => {
  expect(needsConsent({ terms_version: null })).toBe(true);
});

test("consent to an older version must be renewed", () => {
  expect(needsConsent({ terms_version: "2025-01" })).toBe(true);
});

test("consent to the current version is enough", () => {
  expect(needsConsent({ terms_version: CURRENT_TERMS_VERSION })).toBe(false);
});
