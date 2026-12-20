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

/** Reads a nullable `i18n_text` column (typed as Json); the DB domain guarantees both languages are strings. */
export function toI18nText(value: unknown): I18nText | null {
  if (typeof value !== "object" || value === null) return null;
  const { vi, en } = value as Record<string, unknown>;
  return typeof vi === "string" && typeof en === "string" ? { vi, en } : null;
}
