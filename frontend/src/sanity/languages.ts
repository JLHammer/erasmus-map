export type Language = "da" | "en";

/** The language every translated field is filled in for. Mirrors studio/lib/languages.ts. */
export const DEFAULT_LANGUAGE: Language = "da";

/** The locale each language formats dates and country names in. */
export const LOCALES: Record<Language, string> = { da: "da-DK", en: "en-GB" };

/**
 * A GROQ expression for a translated field.
 *
 * Sanity TypeGen evaluates this file to read the queries. */
export const translated = (field: string) =>
  `coalesce(${field}[language == $lang][0].value, ${field}[language == "${DEFAULT_LANGUAGE}"][0].value)`;
