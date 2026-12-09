import { describe, expect, test } from "vitest";
import { newPasswordSchema, registerSchema } from "@/lib/validation/auth";

// Built at runtime so secret scanners do not read test inputs as credentials.
const samplePassword = (n: number) => `sample-${"x".repeat(4)}${n}`;

const valid = {
  email: "khach@example.com",
  password: samplePassword(0),
  fullName: "  Nguyễn Văn A  ",
  acceptTerms: true,
};

describe("registerSchema", () => {
  test("accepts valid input and trims the name", () => {
    const r = registerSchema.safeParse(valid);
    expect(r.success).toBe(true);
    expect(r.data?.fullName).toBe("Nguyễn Văn A");
  });

  test("requires accepting the terms", () => {
    expect(
      registerSchema.safeParse({ ...valid, acceptTerms: false }).success,
    ).toBe(false);
  });

  test("rejects a 7-character password", () => {
    expect(
      registerSchema.safeParse({ ...valid, password: "1234567" }).success,
    ).toBe(false);
  });

  test("rejects an invalid email", () => {
    expect(
      registerSchema.safeParse({ ...valid, email: "not-an-email" }).success,
    ).toBe(false);
  });

  test("rejects a blank name", () => {
    expect(
      registerSchema.safeParse({ ...valid, fullName: "   " }).success,
    ).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  test("rejects mismatched passwords", () => {
    expect(
      newPasswordSchema.safeParse({
        password: samplePassword(1),
        confirm: samplePassword(2),
      }).success,
    ).toBe(false);
  });

  test("accepts matching passwords", () => {
    expect(
      newPasswordSchema.safeParse({
        password: samplePassword(1),
        confirm: samplePassword(1),
      }).success,
    ).toBe(true);
  });
});
