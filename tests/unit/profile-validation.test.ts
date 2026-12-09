import { describe, expect, it } from "vitest";
import { profileSchema } from "@/lib/validation/profile";

const base = { fullName: "Nguyễn Văn A", phone: "", locale: "vi" };

describe("profileSchema", () => {
  it.each(["0912345678", "+84912345678"])("accepts phone %s", (phone) => {
    expect(profileSchema.safeParse({ ...base, phone }).success).toBe(true);
  });

  it.each(["abc", "12", "+84 912 345 678"])("rejects phone %s", (phone) => {
    expect(profileSchema.safeParse({ ...base, phone }).success).toBe(false);
  });

  it("turns an empty phone into null", () => {
    expect(profileSchema.parse(base).phone).toBeNull();
  });

  it("trims the full name", () => {
    expect(profileSchema.parse({ ...base, fullName: "  An  " }).fullName).toBe(
      "An",
    );
  });

  it("rejects a whitespace-only full name", () => {
    expect(profileSchema.safeParse({ ...base, fullName: "   " }).success).toBe(
      false,
    );
  });

  it("rejects a full name over 100 characters", () => {
    expect(
      profileSchema.safeParse({ ...base, fullName: "a".repeat(101) }).success,
    ).toBe(false);
  });

  it("rejects an unknown locale", () => {
    expect(profileSchema.safeParse({ ...base, locale: "fr" }).success).toBe(
      false,
    );
  });
});
