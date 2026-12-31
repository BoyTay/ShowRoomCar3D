import { describe, expect, it } from "vitest";
import { notificationSubject } from "@/lib/notifications/types";

describe("notificationSubject", () => {
  it("finds the order or the visit", () => {
    expect(notificationSubject("deposit_paid", { order_id: "a" })).toEqual({
      kind: "order",
      type: "deposit_paid",
      id: "a",
    });
    expect(notificationSubject("booking_moved", { booking_id: "b" })).toEqual({
      kind: "booking",
      type: "booking_moved",
      id: "b",
    });
  });
  it("leaves out types it does not know and rows without their id", () => {
    expect(notificationSubject("message", { order_id: "a" })).toBeNull();
    expect(notificationSubject("deposit_paid", { booking_id: "b" })).toBeNull();
    expect(notificationSubject("booking_moved", null)).toBeNull();
  });
});
