import { expect, test } from "@playwright/test";

// Against the real server: Next's own fetch behaves differently from a stub
// when a response body is dropped (the request then never ends).
test("a missing photo answers 404 at once and is not cached", async ({
  request,
}) => {
  const res = await request.get("/media/cars/none/cover/none.webp", {
    timeout: 5_000,
  });
  expect(res.status()).toBe(404);
  expect(res.headers()["cache-control"]).toBe("no-store");
});
