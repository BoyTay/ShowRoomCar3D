import { expect, test } from "vitest";
import { pickLocale } from "@/lib/i18n-text";

test("returns the requested language", () => {
  expect(pickLocale({ vi: "Xin chào", en: "Hello" }, "en")).toBe("Hello");
});

test("falls back to Vietnamese when the requested text is empty", () => {
  expect(pickLocale({ vi: "Xin chào", en: "" }, "en")).toBe("Xin chào");
});

test("returns an empty string for missing text", () => {
  expect(pickLocale(null, "vi")).toBe("");
});
