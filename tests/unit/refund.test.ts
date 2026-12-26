import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PaymentProvider } from "@/lib/payments/provider";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/payments", () => ({ paymentProvider: () => null }));

const begin = vi.fn();
const finish = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({
    rpc: (name: string, args: unknown) =>
      name === "begin_refund"
        ? { maybeSingle: () => begin(args) }
        : finish(args),
  }),
}));

const { refundPayment } = await import("@/lib/orders/refund");
const refund = vi.fn();
const provider = { name: "vnpay", refund } as unknown as PaymentProvider;
const actor = { id: "staff-1", by: "staff", ip: "127.0.0.1" } as const;
const payment = {
  id: "p1",
  transaction_ref: "abc",
  amount: 500,
  created_at: "2026-12-26T10:00:00Z",
  raw: { vnp_TransactionNo: "14000001" },
};

beforeEach(() => {
  vi.resetAllMocks();
  begin.mockResolvedValue({ data: payment, error: null });
  finish.mockResolvedValue({ error: null });
});

describe("refundPayment", () => {
  it("sends the payment's own number and records the yes", async () => {
    refund.mockResolvedValue({ error: null, payload: { a: "1" } });
    expect(await refundPayment("p1", actor, provider)).toBe("refunded");
    expect(refund).toHaveBeenCalledWith(
      expect.objectContaining({
        ref: "abc",
        amount: 500,
        transactionNo: "14000001",
      }),
    );
    expect(finish).toHaveBeenCalledWith({
      p_payment: "p1",
      p_actor: "staff-1",
      p_error: null,
      p_payload: { a: "1" },
    });
  });

  it("records why it was refused", async () => {
    refund.mockResolvedValue({ error: "95", payload: {} });
    expect(await refundPayment("p1", actor, provider)).toBe("refused");
    expect(finish.mock.calls[0]![0].p_error).toBe("95");
  });

  it("keeps the refund due when the gateway did not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    refund.mockRejectedValue(new Error("timeout"));
    expect(await refundPayment("p1", actor, provider)).toBe("refused");
    expect(finish.mock.calls[0]![0].p_error).toBe("no_answer");
  });

  it("never calls the gateway when nothing is due or another is on it", async () => {
    begin.mockResolvedValue({ data: null, error: null });
    expect(await refundPayment("p1", actor, provider)).toBe("nothing");
    expect(refund).not.toHaveBeenCalled();
  });

  it("leaves the refund alone while no gateway is connected", async () => {
    expect(await refundPayment("p1", actor, null)).toBe("closed");
    expect(begin).not.toHaveBeenCalled();
  });
});
