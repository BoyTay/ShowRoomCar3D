import { describe, expect, it } from "vitest";
import { lobbyPrice } from "@/lib/lobby/price";
import { formatMoney } from "@/lib/money";

describe("lobbyPrice", () => {
  it("shows VND only", () => {
    expect(lobbyPrice(16_500_000_000, "VND", {}, "vi")).toEqual({
      main: formatMoney(16_500_000_000, "VND", "vi"),
      approxAmount: null,
    });
  });

  it("adds a converted approximation for a foreign currency", () => {
    expect(lobbyPrice(16_500_000_000, "USD", { USD: 0.0000393 }, "vi")).toEqual(
      {
        main: formatMoney(16_500_000_000, "VND", "vi"),
        approxAmount: formatMoney(648_450, "USD", "vi"),
      },
    );
  });

  it("omits the approximation when the rate is missing", () => {
    expect(lobbyPrice(16_500_000_000, "EUR", {}, "en")).toEqual({
      main: formatMoney(16_500_000_000, "VND", "en"),
      approxAmount: null,
    });
  });
});
