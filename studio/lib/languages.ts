/*
 * languages.ts: the content languages and the helpers for translated fields.
 *
 * Translated fields use sanity-plugin-internationalized-array: each one stores an
 * array with one row per language, e.g. [{language: 'da', value: '…'}, {language: 'en', value: '…'}].
 * Danish is required and always has a row. English is optional, and the frontend
 * shows Danish where it's missing.
 */

/** The content languages. Danish comes first because it's the default. */
export const LANGUAGES = [
  { id: "da", title: "Dansk" },
  { id: "en", title: "Engelsk" },
];

export const DEFAULT_LANGUAGE = "da";

/** One row of a translated field, as the plugin stores it. */
export interface TranslatedRow {
  _key: string;
  language?: string;
  value?: unknown;
}

function isEmpty(value: unknown) {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/** Validation for a translated field: the Danish row must be filled in. */
export function requireDanish(rows: TranslatedRow[] | undefined) {
  const danish = rows?.find((row) => row.language === DEFAULT_LANGUAGE);
  if (danish && !isEmpty(danish.value)) return true;
  const message = "Udfyld den danske tekst.";
  return danish ? { message, path: [{ _key: danish._key }, "value"] } : message;
}

/** The Danish value of a translated field, for previews in Studio's lists. */
export function danish(rows: TranslatedRow[] | undefined): string | undefined {
  const value = rows?.find((row) => row.language === DEFAULT_LANGUAGE)?.value;
  return typeof value === "string" ? value : undefined;
}

/**
 * A document preview's title, in Danish. Left out when there's none, so the studio
 * shows its own "Untitled" (a preview's title may be missing, not undefined).
 */
export function danishTitle(rows: TranslatedRow[] | undefined): { title?: string } {
  const title = danish(rows);
  return title === undefined ? {} : { title };
}
