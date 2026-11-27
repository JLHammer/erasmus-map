import { useLayoutEffect } from "react";

import { useNews } from "./queries/useNews";
import { useMapStore } from "./store/mapStore";

/** The news drawer is open (lib/newsDrawer.ts): the news panel is open and there's news to show. */
export function useNewsDrawerOpen() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const { data: news } = useNews();
  return newsOpen && !!news?.length;
}

/**
 * Marks <html> with data-news-open while the news drawer is open, for the CSS that
 * slides it and the things beside it (--news-progress in GlobalStyle).
 */
export function useNewsDrawerSync() {
  const open = useNewsDrawerOpen();

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-news-open", open);
  }, [open]);
}
