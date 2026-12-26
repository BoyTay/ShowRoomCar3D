import { describe, expect, it, vi } from "vitest";
import {
  canonicalQuery,
  sign,
  vnpayProvider,
  vnpayTime,
} from "@/lib/payments/vnpay";

const SECRET = "test-secret";
const config = {
  tmnCode: "TEST0001",
  hashSecret: SECRET,
  payUrl: "https://gateway.test/pay",
  apiUrl: "https://gateway.test/api",
};
const provider = vnpayProvider(config);

const request = {
  ref: "abc123",
  amount: 500_000_000,
  createdAt: new Date("2026-12-24T17:30:05Z"),
  expiresAt: new Date("2026-12-24T17:45:05Z"),
  description: "Dat coc don 1A2B3C4D",
  ip: "127.0.0.1",
  locale: "vi",
  returnUrl: "http://localhost:3000/api/payments/return/vi",
} as const;

const signedParams = (params: Record<string, string>) =>
  new URLSearchParams({
    ...params,
    vnp_SecureHash: sign(canonicalQuery(params), SECRET),
  });

const paid = {
  vnp_Amount: "50000000000",
  vnp_OrderInfo: "Dat coc don 1A2B3C4D",
  vnp_ResponseCode: "00",
  vnp_TransactionNo: "14000001",
  vnp_TransactionStatus: "00",
  vnp_TxnRef: "abc123",
};

describe("canonicalQuery", () => {
  it("sorts by name, drops empty values and encodes like PHP", () => {
    expect(canonicalQuery({ b: "x y*(~)", a: "1/2", c: "" })).toBe(
      "a=1%2F2&b=x+y%2A%28%7E%29",
    );
  });
});

describe("vnpayTime", () => {
  it("is Vietnam time, past midnight too", () => {
    expect(vnpayTime(request.createdAt)).toBe("20261225003005");
  });
});

describe("payUrl", () => {
  const url = new URL(provider.payUrl(request));

  it("asks for the amount in hundredths of a dong, with both times", () => {
    expect(url.searchParams.get("vnp_Amount")).toBe("50000000000");
    expect(url.searchParams.get("vnp_CreateDate")).toBe("20261225003005");
    expect(url.searchParams.get("vnp_ExpireDate")).toBe("20261225004505");
    expect(url.searchParams.get("vnp_Locale")).toBe("vn");
  });

  it("carries a signature over everything before it", () => {
    const [data, hash] = url.search.slice(1).split("&vnp_SecureHash=");
    expect(hash).toBe(sign(data!, SECRET));
  });
});

describe("verify", () => {
  it("reads a paid message", () => {
    expect(provider.verify(signedParams(paid))).toMatchObject({
      ref: "abc123",
      amount: 500_000_000,
      success: true,
      eventId: "abc123:14000001:00",
    });
  });

  it.each([
    ["vnp_ResponseCode", "24"],
    ["vnp_TransactionStatus", "02"],
  ])("is no success when %s is %s", (key, value) => {
    expect(
      provider.verify(signedParams({ ...paid, [key]: value }))?.success,
    ).toBe(false);
  });

  it("refuses a changed amount, a missing signature and another secret", () => {
    const changed = signedParams(paid);
    changed.set("vnp_Amount", "100");
    expect(provider.verify(changed)).toBeNull();
    expect(provider.verify(new URLSearchParams(paid))).toBeNull();
    expect(
      vnpayProvider({ ...config, hashSecret: "other" }).verify(
        signedParams(paid),
      ),
    ).toBeNull();
  });

  it("ignores parameters that are not VNPay's", () => {
    const params = signedParams(paid);
    params.set("utm_source", "x");
    expect(provider.verify(params)?.success).toBe(true);
  });
});

describe("query", () => {
  const answer = (over: Record<string, string> = {}, secret = SECRET) => {
    const fields = {
      vnp_ResponseId: "r1",
      vnp_Command: "querydr",
      vnp_ResponseCode: "00",
      vnp_Message: "OK",
      vnp_TmnCode: "TEST0001",
      vnp_TxnRef: "abc123",
      vnp_Amount: "50000000000",
      vnp_BankCode: "NCB",
      vnp_PayDate: "20261225003105",
      vnp_TransactionNo: "14000001",
      vnp_TransactionType: "01",
      vnp_TransactionStatus: "00",
      vnp_OrderInfo: "x",
      ...over,
    };
    const data = [...Object.values(fields), "", ""].join("|");
    return { ...fields, vnp_SecureHash: sign(data, secret) };
  };
  const ask = async (body: unknown, status = 200) => {
    const fetchImpl = vi.fn(async () => Response.json(body, { status }));
    const result = await vnpayProvider(config, fetchImpl).query({
      ref: "abc123",
      createdAt: request.createdAt,
      ip: "127.0.0.1",
    });
    return { result, fetchImpl };
  };

  it("sends the time the payment was made, signed in the documented order", async () => {
    const { fetchImpl } = await ask(answer());
    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const { vnp_SecureHash, ...body } = JSON.parse(init.body as string);
    expect(body.vnp_TransactionDate).toBe("20261225003005");
    expect(vnp_SecureHash).toBe(
      sign(
        [
          body.vnp_RequestId,
          "2.1.0",
          "querydr",
          "TEST0001",
          "abc123",
          body.vnp_TransactionDate,
          body.vnp_CreateDate,
          body.vnp_IpAddr,
          body.vnp_OrderInfo,
        ].join("|"),
        SECRET,
      ),
    );
  });

  it("tells a paid and a failed payment", async () => {
    expect((await ask(answer())).result).toMatchObject({
      success: true,
      amount: 500_000_000,
    });
    expect(
      (await ask(answer({ vnp_TransactionStatus: "02" }))).result?.success,
    ).toBe(false);
  });

  it("has no answer yet while unfinished or unknown", async () => {
    expect(
      (await ask(answer({ vnp_TransactionStatus: "01" }))).result,
    ).toBeNull();
    expect((await ask({ vnp_ResponseCode: "91" })).result).toBeNull();
  });

  it("throws on a wrong signature or a server error", async () => {
    await expect(ask(answer({}, "other"))).rejects.toThrow(/signature/);
    await expect(ask({}, 500)).rejects.toThrow(/500/);
  });
});

describe("refund", () => {
  const answer = (over: Record<string, string> = {}, secret = SECRET) => {
    const fields = {
      vnp_ResponseId: "r2",
      vnp_Command: "refund",
      vnp_ResponseCode: "00",
      vnp_Message: "OK",
      vnp_TmnCode: "TEST0001",
      vnp_TxnRef: "abc123",
      vnp_Amount: "50000000000",
      vnp_BankCode: "NCB",
      vnp_PayDate: "20261225103105",
      vnp_TransactionNo: "14000002",
      vnp_TransactionType: "02",
      vnp_TransactionStatus: "05",
      vnp_OrderInfo: "x",
      ...over,
    };
    return {
      ...fields,
      vnp_SecureHash: sign(Object.values(fields).join("|"), secret),
    };
  };
  const ask = async (body: unknown, status = 200) => {
    const fetchImpl = vi.fn(async () => Response.json(body, { status }));
    const result = await vnpayProvider(config, fetchImpl).refund({
      ref: "abc123",
      amount: 500_000_000,
      createdAt: request.createdAt,
      transactionNo: "14000001",
      by: "customer",
      ip: "127.0.0.1",
    });
    return { result, fetchImpl };
  };

  it("asks for the whole payment, signed in the documented order", async () => {
    const { result, fetchImpl } = await ask(answer());
    expect(result.error).toBeNull();
    const [, init] = fetchImpl.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const { vnp_SecureHash, ...body } = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      vnp_TransactionType: "02",
      vnp_Amount: "50000000000",
      vnp_TransactionDate: "20261225003005",
    });
    expect(vnp_SecureHash).toBe(
      sign(
        [
          body.vnp_RequestId,
          "2.1.0",
          "refund",
          "TEST0001",
          "02",
          "abc123",
          "50000000000",
          "14000001",
          "20261225003005",
          "customer",
          body.vnp_CreateDate,
          "127.0.0.1",
          body.vnp_OrderInfo,
        ].join("|"),
        SECRET,
      ),
    );
  });

  it("takes 'already asked' for a yes, so trying again is safe", async () => {
    expect((await ask({ vnp_ResponseCode: "94" })).result.error).toBeNull();
  });

  it("tells why it was refused", async () => {
    expect((await ask({ vnp_ResponseCode: "95" })).result.error).toBe("95");
    expect(
      (await ask(answer({ vnp_TransactionStatus: "09" }))).result.error,
    ).toBe("09");
  });

  it("throws when the answer cannot be trusted", async () => {
    await expect(ask(answer({}, "other"))).rejects.toThrow(/signature/);
    await expect(ask(answer({ vnp_TxnRef: "zzz" }))).rejects.toThrow(/another/);
    await expect(ask({}, 502)).rejects.toThrow(/502/);
  });
});
