import { expect, test } from "vitest";
import { pickLocale, toI18nText } from "@/lib/i18n-text";

test("returns the requested language", () => {
  expect(pickLocale({ vi: "Xin chào", en: "Hello" }, "en")).toBe("Hello");
});

test("falls back to Vietnamese when the requested text is empty", () => {
  expect(pickLocale({ vi: "Xin chào", en: "" }, "en")).toBe("Xin chào");
});

test("returns an empty string for missing text", () => {
  expect(pickLocale(null, "vi")).toBe("");
});

test("toI18nText reads both languages and rejects anything else", () => {
  expect(toI18nText({ vi: "a", en: "b" })).toEqual({ vi: "a", en: "b" });
  expect(toI18nText(null)).toBeNull();
  expect(toI18nText({ vi: "a" })).toBeNull();
  expect(toI18nText("text")).toBeNull();
});
