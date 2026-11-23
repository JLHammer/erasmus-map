/*
 * NewsButton: the round news icon in the top-left corner, just left of the DA/EN
 * slider. It opens and
 * closes the news panel (NewsPanel), which opens just below it. The panel is open
 * from the start, so the button is mostly for opening it again after it's closed.
 *
 * It looks like the info button. It's left out when there's no news to show.
 */

import { Newspaper } from "lucide-react";
import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { NEWS_PANEL_ID } from "./NewsPanel";
import { roundButton } from "./panelStyles";

export function NewsButton() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const toggleNews = useMapStore((s) => s.toggleNews);
  const { data: news } = useNews();
  const { t } = useLanguage();

  if (!news?.length) return null;

  return (
    <Button
      type="button"
      aria-label={t.news}
      aria-expanded={newsOpen}
      aria-controls={NEWS_PANEL_ID}
      onClick={toggleNews}
    >
      <Newspaper size={22} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${SCREEN_MARGIN_PX}px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
