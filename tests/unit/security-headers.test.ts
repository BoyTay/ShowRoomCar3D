import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security-headers";

const options = {
  supabaseUrl: "https://abc.supabase.co/",
  payUrl: undefined,
  dev: false,
};
const part = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((p) => p.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

describe("contentSecurityPolicy", () => {
  const policy = contentSecurityPolicy(options);

  it("lets no other site's scripts in, or eval", () => {
    expect(part(policy, "script-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
    ]);
  });
  it("allows eval in development only", () => {
    const dev = contentSecurityPolicy({ ...options, dev: true });
    expect(part(dev, "script-src")).toContain("'unsafe-eval'");
  });
  it("reads files from Storage, by origin", () => {
    for (const name of ["img-src", "media-src", "connect-src"])
      expect(part(policy, name)).toContain("https://abc.supabase.co");
  });
  it("hears from the database over a socket", () => {
    expect(part(policy, "connect-src")).toContain("wss://abc.supabase.co");
  });
  it("cannot be framed", () => {
    expect(part(policy, "frame-ancestors")).toEqual(["'none'"]);
  });
  it("lets a form lead to the gateway in use", () => {
    expect(part(policy, "form-action")).toContain(
      "https://sandbox.vnpayment.vn",
    );
    const real = contentSecurityPolicy({
      ...options,
      payUrl: "https://pay.vnpay.vn/vpcpay.html",
    });
    expect(part(real, "form-action")).toContain("https://pay.vnpay.vn");
    expect(real).not.toContain("sandbox");
  });
  it("is one line", () => {
    for (const { value } of securityHeaders(options))
      expect(value).not.toMatch(/[\r\n]/);
  });
});
