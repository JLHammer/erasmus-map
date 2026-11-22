import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { informationQueryOptions } from "../../sanity/groq/information";
import { useLanguageStore } from "../store/languageStore";

/**
 * The text about the Globalisation Office and Erasmus+ in the chosen language, or
 * null when the Office has switched it off. Refreshed in the background with the
 * rest (useBackgroundRefresh). Switching language keeps the old text until the new
 * one arrives.
 */
export function useInformation() {
  const language = useLanguageStore((s) => s.language);
  return useQuery({ ...informationQueryOptions(language), placeholderData: keepPreviousData });
}
