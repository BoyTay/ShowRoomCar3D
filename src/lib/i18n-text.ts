import type { Locale } from "@/i18n/routing";

/** Bilingual DB text (`i18n_text` domain). */
export type I18nText = { vi: string; en: string };

/** Text in `locale`, falling back to Vietnamese when that translation is empty. */
export function pickLocale(
  text: I18nText | null | undefined,
  locale: Locale,
): string {
  if (!text) return "";
  return text[locale].trim() !== "" ? text[locale] : text.vi;
}
