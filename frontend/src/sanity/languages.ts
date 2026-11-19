/*
 * languages.ts: the content languages, and how queries read translated fields.
 *
 * Translated fields are stored as one row per language (see
 * studio/lib/languages.ts). Danish is required and English optional, so every
 * query asks for the screen's language and falls back to Danish.
 */

export type Language = "da" | "en";

/** The language every translated field is filled in for. Mirrors studio/lib/languages.ts. */
export const DEFAULT_LANGUAGE: Language = "da";

/** The locale each language formats dates and country names in. */
export const LOCALES: Record<Language, string> = { da: "da-DK", en: "en-GB" };

/**
 * A GROQ expression for a translated field: the row in `$lang`, or else the Danish
 * row. Use it inside a projection, e.g. `"title": ${translated("title")}`.
 *
 * Sanity TypeGen evaluates this file to read the queries, and it only understands
 * simple code: keep this a one-expression arrow function (no { … } body) and
 * DEFAULT_LANGUAGE a plain annotated constant (no `satisfies` or `as`).
 */
export const translated = (field: string) =>
  `coalesce(${field}[language == $lang][0].value, ${field}[language == "${DEFAULT_LANGUAGE}"][0].value)`;
