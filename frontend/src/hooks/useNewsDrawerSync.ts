import { useLayoutEffect } from "react";

import { useNewsDrawerOpen } from "./useNewsDrawerOpen";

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
