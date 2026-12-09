import { describe, expect, it } from "vitest";
import { verifyCronSecret } from "@/lib/cron";

const SECRET = "a-very-long-cron-secret-value";
const req = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/cron/keepalive", {
    method: "POST",
    headers,
  });

describe("verifyCronSecret", () => {
  it("accepts the matching secret", () => {
    expect(verifyCronSecret(req({ "x-cron-secret": SECRET }), SECRET)).toBe(
      true,
    );
  });

  it("rejects a wrong secret of the same length", () => {
    const wrong = SECRET.replace(/.$/, "X");
    expect(verifyCronSecret(req({ "x-cron-secret": wrong }), SECRET)).toBe(
      false,
    );
  });

  it("rejects a missing header", () => {
    expect(verifyCronSecret(req(), SECRET)).toBe(false);
  });

  it("rejects a secret of a different length", () => {
    expect(verifyCronSecret(req({ "x-cron-secret": "short" }), SECRET)).toBe(
      false,
    );
  });
});
