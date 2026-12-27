import type { Locale } from "@/i18n/routing";

const TAGS = { vi: "vi-VN", en: "en-GB" } as const;
const timeZone = "Asia/Ho_Chi_Minh";

/** "08:00", in Vietnam. */
export const formatHour = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));

/** "Thứ Hai, 28/12" */
export const formatDay = (iso: string, locale: Locale) =>
  new Intl.DateTimeFormat(TAGS[locale], {
    timeZone,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));

/** "T2" and "28/12", for a button. */
export function formatShortDay(iso: string, locale: Locale) {
  const date = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(TAGS[locale], { timeZone, ...options }).format(
      date,
    );
  return {
    weekday: part({ weekday: "short" }),
    // Vietnamese puts a hyphen between the two when they stand alone.
    day: part({ day: "2-digit", month: "2-digit" }).replace("-", "/"),
  };
}

/** The day in Vietnam, "2026-12-28": to group visits by. */
export const dayKey = (iso: string) =>
  new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 10);
