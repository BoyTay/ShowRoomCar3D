/** What a gateway says about one payment, after its signature was checked. */
export type PaymentOutcome = {
  /** Our reference: payments.transaction_ref. */
  ref: string;
  /** VND. */
  amount: number;
  success: boolean;
  /** Tells a repeated message from a new one. */
  eventId: string;
  payload: Record<string, string>;
};

export type PayRequest = {
  ref: string;
  /** VND. */
  amount: number;
  createdAt: Date;
  expiresAt: Date;
  /** Shown to the customer by the gateway; plain ASCII. */
  description: string;
  ip: string;
  locale: "vi" | "en";
  returnUrl: string;
};

export type RefundRequest = {
  /** The payment to give back: payments.transaction_ref. */
  ref: string;
  /** VND; always the whole payment. */
  amount: number;
  createdAt: Date;
  /** The gateway's own number of the payment, when it gave one. */
  transactionNo: string;
  by: "customer" | "staff";
  ip: string;
};

/** `error` is null once the gateway took the refund, else its code. */
export type RefundOutcome = {
  error: string | null;
  payload: Record<string, string>;
};

/** A payment gateway. */
export interface PaymentProvider {
  readonly name: string;
  /** Address of the gateway's page for this payment. */
  payUrl(request: PayRequest): string;
  /** Reads a signed message from the gateway; null when the signature is wrong. */
  verify(params: URLSearchParams): PaymentOutcome | null;
  /** Asks the gateway about one payment; null while it has no final answer. */
  query(payment: {
    ref: string;
    createdAt: Date;
    ip: string;
  }): Promise<PaymentOutcome | null>;
  /**
   * Gives a payment back in full. Asking again is safe: the gateway knows what
   * it already gave back. Throws when it did not answer.
   */
  refund(request: RefundRequest): Promise<RefundOutcome>;
}
