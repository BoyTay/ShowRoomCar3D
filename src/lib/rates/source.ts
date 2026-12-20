import type { Currency } from "@/lib/money";

export type RateQuote = {
  currency: Exclude<Currency, "VND">;
  ratePerVnd: number;
};

export interface ExchangeRateSource {
  readonly name: string;
  /** Returns "units of currency per 1 VND" for each requested currency. */
  fetchRates(
    currencies: readonly Exclude<Currency, "VND">[],
  ): Promise<RateQuote[]>;
}

/** Any failure to obtain trustworthy rates. The message never carries response data. */
export class RateSourceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "RateSourceError";
  }
}
