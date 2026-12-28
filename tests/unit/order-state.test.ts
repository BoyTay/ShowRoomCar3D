import { describe, expect, it } from "vitest";
import {
  depositOf,
  freeCancelUntil,
  shownStatus,
  timeLeft,
} from "@/lib/orders/state";

const now = new Date("2026-12-24T10:00:00Z");

describe("shownStatus", () => {
  it("shows an overdue order as expired before the job marks it", () => {
    const order = { status: "pending_payment" as const };
    expect(
      shownStatus({ ...order, expires_at: "2026-12-24T10:00:00Z" }, now),
    ).toBe("expired");
    expect(
      shownStatus({ ...order, expires_at: "2026-12-24T10:00:01Z" }, now),
    ).toBe("pending_payment");
  });

  it("leaves paid orders alone", () => {
    expect(
      shownStatus(
        { status: "deposit_paid", expires_at: "2026-12-24T09:00:00Z" },
        now,
      ),
    ).toBe("deposit_paid");
  });
});

describe("timeLeft", () => {
  it.each([
    [15 * 60_000, "15:00"],
    [61_500, "1:02"],
    [0, "0:00"],
    [-5000, "0:00"],
  ])("%i ms is %s", (ms, text) => {
    expect(timeLeft(new Date(now.getTime() + ms), now)).toBe(text);
  });
});

it("gives 24 hours from the payment", () => {
  expect(freeCancelUntil("2026-12-24T10:00:00Z").toISOString()).toBe(
    "2026-12-25T10:00:00.000Z",
  );
});

it("rounds the deposit to a whole dong, never to nothing", () => {
  const max = 1_000_000_000;
  expect(depositOf(12_345_678_910, 0.05, max).amount).toBe(617_283_946);
  expect(depositOf(1, 0.05, max).amount).toBe(1);
  expect(depositOf(20_000_000_000, 0.05, max)).toEqual({
    amount: max,
    capped: false,
  });
  expect(depositOf(20_000_000_100, 0.05, max)).toEqual({
    amount: max,
    capped: true,
  });
});
