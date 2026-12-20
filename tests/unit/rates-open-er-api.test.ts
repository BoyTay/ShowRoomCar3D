import { describe, expect, it } from "vitest";
import { RateSourceError } from "@/lib/rates/source";
import { openErApiSource } from "@/lib/rates/open-er-api";

function fakeFetch(
  body: unknown,
  init: { status?: number } = {},
): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(body), {
      status: init.status ?? 200,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
}

const ok = { result: "success", rates: { USD: 1, VND: 26000, EUR: 0.92 } };

describe("openErApiSource", () => {
  it("has the provider name", () => {
    expect(openErApiSource(fakeFetch(ok)).name).toBe("open.er-api.com");
  });

  it("requests the USD base endpoint", async () => {
    let url = "";
    const spy = (async (input: RequestInfo | URL) => {
      url = String(input);
      return new Response(JSON.stringify(ok));
    }) as typeof fetch;
    await openErApiSource(spy).fetchRates(["USD"]);
    expect(url).toBe("https://open.er-api.com/v6/latest/USD");
  });

  it("converts USD-based rates to per-VND rates", async () => {
    const quotes = await openErApiSource(fakeFetch(ok)).fetchRates([
      "USD",
      "EUR",
    ]);
    expect(quotes).toEqual([
      { currency: "USD", ratePerVnd: 1 / 26000 },
      { currency: "EUR", ratePerVnd: 0.92 / 26000 },
    ]);
  });

  it("rejects an error result", async () => {
    await expect(
      openErApiSource(
        fakeFetch({ result: "error", "error-type": "x" }),
      ).fetchRates(["USD"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });

  it("rejects when VND is missing", async () => {
    await expect(
      openErApiSource(
        fakeFetch({ result: "success", rates: { USD: 1, EUR: 0.92 } }),
      ).fetchRates(["USD"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });

  it.each([0, -1, "x"])("rejects a requested rate of %j", async (bad) => {
    const body = { result: "success", rates: { USD: 1, VND: 26000, EUR: bad } };
    await expect(
      openErApiSource(fakeFetch(body)).fetchRates(["EUR"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });

  it("rejects a requested currency that is absent", async () => {
    const body = { result: "success", rates: { USD: 1, VND: 26000 } };
    await expect(
      openErApiSource(fakeFetch(body)).fetchRates(["EUR"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });

  it("rejects HTTP 429", async () => {
    await expect(
      openErApiSource(fakeFetch({}, { status: 429 })).fetchRates(["USD"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });

  it("wraps network failures", async () => {
    const boom = (async () => {
      throw new Error("secret-host refused");
    }) as typeof fetch;
    const err = await openErApiSource(boom)
      .fetchRates(["USD"])
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RateSourceError);
    expect((err as Error).message).not.toContain("secret-host");
  });

  it("rejects a non-JSON body", async () => {
    const html = (async () => new Response("<html>")) as typeof fetch;
    await expect(
      openErApiSource(html).fetchRates(["USD"]),
    ).rejects.toBeInstanceOf(RateSourceError);
  });
});
