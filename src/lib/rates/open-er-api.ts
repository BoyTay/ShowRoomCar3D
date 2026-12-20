import { z } from "zod";
import {
  RateSourceError,
  type ExchangeRateSource,
  type RateQuote,
} from "./source";

const ENDPOINT = "https://open.er-api.com/v6/latest/USD";
const TIMEOUT_MS = 10_000;

const responseSchema = z.object({
  result: z.literal("success"),
  rates: z.record(z.string(), z.unknown()),
});

const rateSchema = z.number().finite().positive();

export function openErApiSource(
  fetchImpl: typeof fetch = fetch,
): ExchangeRateSource {
  return {
    name: "open.er-api.com",
    async fetchRates(currencies) {
      let response: Response;
      try {
        response = await fetchImpl(ENDPOINT, {
          cache: "no-store",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch (cause) {
        throw new RateSourceError("Exchange-rate request failed", { cause });
      }
      if (!response.ok) {
        throw new RateSourceError(
          `Exchange-rate provider returned HTTP ${response.status}`,
        );
      }

      let json: unknown;
      try {
        json = await response.json();
      } catch (cause) {
        throw new RateSourceError("Exchange-rate response was not valid JSON", {
          cause,
        });
      }

      const parsed = responseSchema.safeParse(json);
      if (!parsed.success) {
        throw new RateSourceError(
          "Exchange-rate response had an unexpected shape",
        );
      }
      const { rates } = parsed.data;

      const vndPerUsd = rateSchema.safeParse(rates.VND);
      if (!vndPerUsd.success) {
        throw new RateSourceError(
          "Exchange-rate response has no usable VND rate",
        );
      }

      const quotes: RateQuote[] = [];
      for (const currency of currencies) {
        const perUsd = rateSchema.safeParse(rates[currency]);
        if (!perUsd.success) {
          throw new RateSourceError(
            `Exchange-rate response has no usable ${currency} rate`,
          );
        }
        quotes.push({ currency, ratePerVnd: perUsd.data / vndPerUsd.data });
      }
      return quotes;
    },
  };
}
