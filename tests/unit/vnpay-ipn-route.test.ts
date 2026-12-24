import { beforeEach, describe, expect, it, vi } from "vitest";

const verify = vi.fn();
const settle = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/payments", () => ({
  paymentProvider: () => ({ name: "vnpay", verify }),
}));
vi.mock("@/lib/orders/settle", () => ({ settle }));

const { GET } = await import("@/app/api/payments/webhook/vnpay/route");
const call = async () =>
  (await GET(new Request("http://localhost/api?vnp_TxnRef=x"))).json();

describe("GET /api/payments/webhook/vnpay", () => {
  beforeEach(() => {
    verify.mockReturnValue({ ref: "x" });
    settle.mockReset();
  });

  it("records nothing without a valid signature", async () => {
    verify.mockReturnValue(null);
    expect(await call()).toMatchObject({ RspCode: "97" });
    expect(settle).not.toHaveBeenCalled();
  });

  it.each([
    ["paid", "00"],
    ["refund_due", "00"],
    ["failed", "00"],
    ["already", "02"],
    ["not_found", "01"],
    ["amount_mismatch", "04"],
  ])("answers %s with %s", async (result, code) => {
    settle.mockResolvedValue(result);
    expect(await call()).toMatchObject({ RspCode: code });
  });

  it("asks VNPay to try again when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    settle.mockRejectedValue(new Error("down"));
    expect(await call()).toMatchObject({ RspCode: "99" });
  });
});
