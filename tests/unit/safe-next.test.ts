import { describe, expect, test } from "vitest";
import { safeNextPath } from "@/lib/auth/safe-next";

describe("safeNextPath", () => {
  test.each(["/account/profile", "/en/account", "/reset/update?x=1"])(
    "keeps local path %s",
    (p) => {
      expect(safeNextPath(p)).toBe(p);
    },
  );

  test.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/%5Cevil.com",
    "\\\\evil.com",
    "javascript:alert(1)",
    // URL parsers strip tab/CR/LF, turning "/\t/evil.com" into "//evil.com".
    "/\t/evil.com",
    "/%09/evil.com",
    "/\n/evil.com",
    "/%0d/evil.com",
    "/%0A/evil.com",
    "/\u007f/evil.com",
    "account",
    "",
    null,
    undefined,
  ])("rejects %s", (p) => {
    expect(safeNextPath(p)).toBe("/");
  });

  test("uses the given fallback", () => {
    expect(safeNextPath("//evil.com", "/account/profile")).toBe(
      "/account/profile",
    );
  });
});
