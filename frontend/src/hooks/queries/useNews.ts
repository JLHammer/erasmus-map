import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { newsQueryOptions } from "../../sanity/groq/news";
import { useLanguageStore } from "../store/languageStore";

/**
 * The news shown right now in the chosen language, newest first. Refreshed in the
 * background with the rest (useBackgroundRefresh). Switching language keeps the old
 * news until the new arrives.
 */
export function useNews() {
  const language = useLanguageStore((s) => s.language);
  return useQuery({ ...newsQueryOptions(language), placeholderData: keepPreviousData });
}
