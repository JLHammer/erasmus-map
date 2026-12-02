/** The screen's languages, in the DA/EN toggle's order (left to right). */
export const LANGUAGES = ["da", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** True for a language the screen has, e.g. to check a saved value. */
export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

/** The language every translated field is filled in for. Mirrors studio/lib/languages.ts. */
export const DEFAULT_LANGUAGE: Language = "da";

/** The locale each language formats dates and country names in. */
export const LOCALES: Record<Language, string> = { da: "da-DK", en: "en-GB" };

/**
 * A GROQ expression for a translated field.
 *
 * Sanity TypeGen evaluates this file to read the queries. TypeScript can't: to it a
 * query built with this is just a string, so the client's typed overloads never match
 * it. Each fetch names its result type instead, e.g. fetch<NewsQueryResult>(…).
 */
export const translated = (field: string) =>
  `coalesce(${field}[language == $lang][0].value, ${field}[language == "${DEFAULT_LANGUAGE}"][0].value)`;
