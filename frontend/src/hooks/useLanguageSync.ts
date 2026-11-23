import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { activitiesQueryOptions } from "../sanity/groq/activities";
import { informationQueryOptions } from "../sanity/groq/information";
import { newsQueryOptions } from "../sanity/groq/news";
import { useLanguage } from "./useLanguage";

/**
 * Keeps the page in step with the chosen language: <html lang> (for screen readers
 * and the browser's hyphenation), the tab title, and the other language's content
 * fetched in advance, so the DA/EN button switches instantly.
 */
export function useLanguageSync() {
  const queryClient = useQueryClient();
  const { language, t } = useLanguage();

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.pageTitle;

    const other = t.otherLanguage.language;
    void queryClient.prefetchQuery(activitiesQueryOptions(other));
    void queryClient.prefetchQuery(informationQueryOptions(other));
    void queryClient.prefetchQuery(newsQueryOptions(other));
  }, [queryClient, language, t]);
}
