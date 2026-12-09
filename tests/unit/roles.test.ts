import { describe, expect, it } from "vitest";
import { hasRole } from "@/lib/auth/roles";

describe("hasRole", () => {
  it("lets a higher role through", () => {
    expect(hasRole("admin", "staff")).toBe(true);
  });

  it("accepts the exact role", () => {
    expect(hasRole("staff", "staff")).toBe(true);
  });

  it("stops a lower role", () => {
    expect(hasRole("customer", "staff")).toBe(false);
  });

  it("stops a signed-out visitor", () => {
    expect(hasRole(null, "customer")).toBe(false);
  });
});
