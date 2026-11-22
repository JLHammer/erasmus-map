import { STRINGS } from "../i18n/strings";
import { LOCALES } from "../sanity/languages";
import { useLanguageStore } from "./store/languageStore";

/**
 * The current language, its locale (for Intl: dates, country names) and `t`, the
 * interface's strings in that language. Re-renders when the language changes.
 */
export function useLanguage() {
  const language = useLanguageStore((s) => s.language);
  return { language, locale: LOCALES[language], t: STRINGS[language] };
}
