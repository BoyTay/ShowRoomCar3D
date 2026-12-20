import { describe, expect, it } from "vitest";
import { canDeposit, statusBadge } from "@/lib/catalog/status";

describe("canDeposit", () => {
  it("is true only for a published, available car", () => {
    expect(canDeposit({ status: "available", is_published: true })).toBe(true);
    expect(canDeposit({ status: "available", is_published: false })).toBe(
      false,
    );
    expect(canDeposit({ status: "holding", is_published: true })).toBe(false);
    expect(canDeposit({ status: "reserved", is_published: true })).toBe(false);
    expect(canDeposit({ status: "sold", is_published: true })).toBe(false);
  });
});

describe("statusBadge", () => {
  it("has no badge for available cars", () => {
    expect(statusBadge("available")).toBeNull();
  });
  it("maps the other statuses to themselves", () => {
    expect(statusBadge("holding")).toBe("holding");
    expect(statusBadge("reserved")).toBe("reserved");
    expect(statusBadge("sold")).toBe("sold");
  });
});
