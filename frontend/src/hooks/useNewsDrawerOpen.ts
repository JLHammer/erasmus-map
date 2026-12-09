import { useNews } from "./queries/useNews";
import { useMapStore } from "./store/mapStore";

/** The news drawer is open (lib/overlay/newsDrawer.ts): the news panel is open and there's news to show. */
export function useNewsDrawerOpen() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const { data: news } = useNews();
  return newsOpen && !!news?.length;
}
