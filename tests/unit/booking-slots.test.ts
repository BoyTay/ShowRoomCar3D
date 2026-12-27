import { describe, expect, it } from "vitest";
import { dayKey, formatHour, formatShortDay } from "@/lib/bookings/format";
import { isAhead, shownBooking, slotDays } from "@/lib/bookings/slots";

const hours = (slots: string[]) => slots.map(formatHour);

describe("slotDays", () => {
  // Sunday 27 December 2026, 09:43 UTC: 16:43 in Vietnam.
  const days = slotDays(new Date("2026-12-27T09:43:00Z"));

  it("leaves Sundays out and stops 14 days ahead", () => {
    expect(days.map((d) => d.date)).toEqual([
      ...["28", "29", "30", "31"].map((d) => `2026-12-${d}`),
      ...["01", "02", "04", "05", "06", "07", "08", "09"].map(
        (d) => `2027-01-${d}`,
      ),
    ]);
  });

  it("offers nine hours a day, 8:00 to 16:00 in Vietnam", () => {
    expect(hours(days[0]!.slots)).toEqual([
      "08:00",
      "09:00",
      "10:00",
      "11:00",
      "12:00",
      "13:00",
      "14:00",
      "15:00",
      "16:00",
    ]);
    expect(days[0]!.slots[0]).toBe("2026-12-28T01:00:00.000Z");
  });

  it("asks for two hours' notice on the day itself", () => {
    // Monday, 11:00 in Vietnam sharp.
    const [today] = slotDays(new Date("2026-12-28T04:00:00Z"));
    expect(hours(today!.slots)).toEqual(["13:00", "14:00", "15:00", "16:00"]);
  });

  it("drops a day that is over, and knows the day changes in Vietnam first", () => {
    expect(slotDays(new Date("2026-12-28T08:00:00Z"))[0]!.date).toBe(
      "2026-12-29",
    );
    // 18:00 UTC on Monday is already Tuesday there.
    expect(slotDays(new Date("2026-12-28T18:00:00Z"))[0]!.date).toBe(
      "2026-12-29",
    );
  });
});

describe("a booking's state", () => {
  const visit = {
    status: "pending" as const,
    scheduled_at: "2026-12-28T01:00:00Z",
    ends_at: "2026-12-28T02:00:00Z",
  };
  it("lapses when nobody answered in time", () => {
    expect(shownBooking(visit, new Date("2026-12-28T01:59:00Z"))).toBe(
      "pending",
    );
    expect(shownBooking(visit, new Date("2026-12-28T02:00:00Z"))).toBe(
      "lapsed",
    );
  });
  it("can change until it begins", () => {
    expect(isAhead(visit, new Date("2026-12-28T00:59:00Z"))).toBe(true);
    expect(isAhead(visit, new Date("2026-12-28T01:00:00Z"))).toBe(false);
    expect(
      isAhead({ ...visit, status: "cancelled" }, new Date("2026-12-27")),
    ).toBe(false);
  });
});

it("days are Vietnamese days", () => {
  expect(dayKey("2026-12-27T18:00:00Z")).toBe("2026-12-28");
  expect(formatShortDay("2026-12-28T01:00:00Z", "vi").day).toBe("28/12");
});
